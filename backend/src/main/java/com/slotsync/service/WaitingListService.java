package com.slotsync.service;

import com.slotsync.algorithm.ConflictDetectionAlgorithm;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ConflictResult;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OccupiedInterval;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OperatingWindow;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ResourceRules;
import com.slotsync.algorithm.WaitingListPriorityAlgorithm;
import com.slotsync.algorithm.WaitingListPriorityAlgorithm.ScoreBreakdown;
import com.slotsync.algorithm.WaitingListPriorityAlgorithm.WaitingCandidate;
import com.slotsync.config.SlotSyncProperties;
import com.slotsync.dto.booking.BookingDtos.BookingDto;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.dto.waitlist.WaitlistDtos.JoinWaitlistRequest;
import com.slotsync.dto.waitlist.WaitlistDtos.WaitingListDto;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.BookingConflictException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class WaitingListService {

    private static final List<BookingStatus> CAPACITY_STATUSES = List.of(
            BookingStatus.PENDING_APPROVAL, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN);
    private static final List<BookingStatus> FAIRNESS_STATUSES = List.of(
            BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN, BookingStatus.COMPLETED);

    private final WaitingListRepository waitingListRepository;
    private final ResourceRepository resourceRepository;
    private final ResourceScheduleRepository scheduleRepository;
    private final BlockedSlotRepository blockedSlotRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final WaitingListPriorityAlgorithm priorityAlgorithm;
    private final ConflictDetectionAlgorithm conflictDetectionAlgorithm;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final SiteSettingsService siteSettingsService;
    private final IdempotencyService idempotencyService;
    private final SlotSyncProperties properties;
    private final Clock campusClock;
    private final SlotSyncMapper mapper;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public WaitingListDto joinWaitingList(JoinWaitlistRequest req, User actor, String ipAddress) {
        if (!actor.isActive()) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "Your account is inactive.");
        }
        LocalDateTime start = LocalDateTime.of(req.requestedDate(), req.requestedStartTime());
        LocalDateTime end = LocalDateTime.of(req.requestedDate(), req.requestedEndTime());

        if (!start.isBefore(end)) {
            throw new BadRequestException("Requested end time must be after start time.");
        }
        if (start.getSecond() != 0 || start.getNano() != 0 || end.getSecond() != 0 || end.getNano() != 0) {
            throw new BadRequestException("Requested times must align to exact whole minutes.");
        }
        if (!start.isAfter(LocalDateTime.now(campusClock))) {
            throw new BadRequestException("Cannot join the waiting list for a past or current time slot.");
        }

        // Lock resource row so active checks and duplicate prevention serialize
        Resource resource = resourceRepository.findByIdForUpdate(req.resourceId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        if (resource.getStatus() != ResourceStatus.ACTIVE) {
            throw new BadRequestException("Resource is not currently active for reservations.");
        }

        int seatsRequested = resource.getBookingMode() == BookingMode.EXCLUSIVE
                ? resource.getCapacity()
                : (req.seatsRequested() != null ? req.seatsRequested() : 1);
        if (seatsRequested < 1 || seatsRequested > resource.getCapacity()) {
            throw new BadRequestException("Requested seats must be between 1 and " + resource.getCapacity() + ".");
        }

        String activeKey = WaitingListEntry.buildActiveKey(actor.getId(), resource.getId(), start, end);
        if (waitingListRepository.existsByActiveKey(activeKey)) {
            throw new SlotSyncException(HttpStatus.CONFLICT,
                    "You already have an active waiting-list request for this resource and time window.");
        }

        // Anti-manipulation: sanitize urgency server-side based on user role
        UrgencyLevel urgency = priorityAlgorithm.sanitizeUrgencyForRole(req.urgencyLevel(), actor.getRole());

        Instant now = Instant.now();
        long recentBookings = countRecentBookings(actor.getId());
        double fairnessScore = priorityAlgorithm.computeFairnessScore(recentBookings);

        WaitingListEntry entry = WaitingListEntry.builder()
                .resource(resource)
                .user(actor)
                .requestedDate(req.requestedDate())
                .requestedStartTime(req.requestedStartTime())
                .requestedEndTime(req.requestedEndTime())
                .startDateTime(start)
                .endDateTime(end)
                .seatsRequested(seatsRequested)
                .purpose(req.purpose().trim())
                .urgencyLevel(urgency)
                .previousFailedAttempts(0)
                .fairnessAdjustmentScore(fairnessScore)
                .priorityScore(0.0)
                .status(WaitingListStatus.WAITING)
                .activeKey(activeKey)
                .build();
        entry = waitingListRepository.save(entry);

        ScoreBreakdown breakdown = priorityAlgorithm.score(new WaitingCandidate(
                entry.getId(), entry.getCreatedAt(), entry.getUrgencyLevel(),
                entry.getPreviousFailedAttempts(), recentBookings
        ), now);
        entry.setPriorityScore(breakdown.totalScore());
        entry.setFairnessAdjustmentScore(breakdown.fairnessScore());
        entry = waitingListRepository.save(entry);

        notificationService.sendIdempotent(
                actor,
                NotificationType.WAITING_LIST_JOINED,
                "Added to Waiting List: " + resource.getName(),
                "You are queued for " + req.requestedDate() + " (" + req.requestedStartTime()
                        + " - " + req.requestedEndTime() + "). Priority score: " + breakdown.totalScore() + ".",
                "WAITING_LIST",
                entry.getId(),
                "WL_JOIN:" + entry.getId()
        );

        auditLogService.record(actor, "WAITING_LIST_JOINED", "WAITING_LIST", String.valueOf(entry.getId()),
                "Resource " + resource.getCode() + " score=" + breakdown.totalScore() + " urgency=" + urgency, ipAddress);

        int position = computeQueuePosition(entry);
        return mapper.toWaitingListDto(entry, position,
                breakdown.waitDurationScore(), breakdown.urgencyScore(),
                breakdown.failedAttemptsScore(), breakdown.fairnessScore());
    }

    @Transactional(readOnly = true)
    public List<WaitingListDto> getMyWaitlist(Long userId) {
        Instant now = Instant.now();
        long recentBookings = countRecentBookings(userId);
        return waitingListRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(entry -> {
                    ScoreBreakdown bd = priorityAlgorithm.score(new WaitingCandidate(
                            entry.getId(), entry.getCreatedAt(), entry.getUrgencyLevel(),
                            entry.getPreviousFailedAttempts(), recentBookings), now);
                    return mapper.toWaitingListDto(
                            entry,
                            entry.getStatus() == WaitingListStatus.WAITING ? computeQueuePosition(entry) : null,
                            bd.waitDurationScore(), bd.urgencyScore(), bd.failedAttemptsScore(), bd.fairnessScore()
                    );
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<WaitingListDto> getAllWaitlist(WaitingListStatus status, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        PageRequest pageable = PageRequest.of(Math.max(page, 0), safeSize);
        Page<WaitingListEntry> result = status != null
                ? waitingListRepository.findByStatusOrderByPriorityScoreDescCreatedAtAscIdAsc(status, pageable)
                : waitingListRepository.findAllByOrderByCreatedAtDesc(pageable);
        return PageResponse.from(result.map(entry -> mapper.toWaitingListDto(entry, null)));
    }

    @Transactional
    public void cancelEntry(Long entryId, User actor, String ipAddress) {
        WaitingListEntry entry = waitingListRepository.findWithDetailsById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Waiting-list entry not found."));

        boolean isOwner = entry.getUser().getId().equals(actor.getId());
        boolean isAdmin = actor.getRole().isStaffOrAbove();
        if (!isOwner && !isAdmin) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You cannot remove another user's waiting-list entry.");
        }

        if (entry.getStatus() != WaitingListStatus.WAITING && entry.getStatus() != WaitingListStatus.OFFERED) {
            throw new BadRequestException("Only waiting or offered requests can be cancelled.");
        }

        boolean wasOffered = entry.getStatus() == WaitingListStatus.OFFERED;
        Resource resource = resourceRepository.findByIdForUpdate(entry.getResource().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));

        entry.setStatus(WaitingListStatus.CANCELLED);
        entry.setActiveKey(null);
        entry.setOfferExpiresAt(null);
        waitingListRepository.save(entry);

        auditLogService.record(actor, "WAITING_LIST_CANCELLED", "WAITING_LIST", String.valueOf(entryId),
                "Cancelled waitlist entry for " + resource.getCode(), ipAddress);

        if (wasOffered) {
            promoteNextForWindow(resource, entry.getStartDateTime(), entry.getEndDateTime());
        }
    }

    /**
     * Atomically accepts a temporary waiting-list offer and converts it into a confirmed/pending Booking.
     * Serializes on the parent Resource row lock to guarantee zero double allocation.
     * Supports durable Idempotency-Key retries.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = SlotSyncException.class)
    public BookingDto acceptOffer(Long entryId, User actor, String ipAddress) {
        return acceptOffer(entryId, actor, ipAddress, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = SlotSyncException.class)
    public BookingDto acceptOffer(Long entryId, User actor, String ipAddress, String rawIdempotencyKey) {
        if (!actor.isActive()) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "Your account is deactivated.");
        }
        String idempotencyKey = idempotencyService.normalizeKey(rawIdempotencyKey);
        String reqHash = idempotencyKey != null
                ? idempotencyService.hashPayload(Map.of("action", "ACCEPT_OFFER", "entryId", entryId))
                : null;
        if (idempotencyKey != null) {
            var cached = idempotencyService.lookup(idempotencyKey, actor.getId(), "WAITLIST_ACCEPT", reqHash);
            if (cached.isPresent()) {
                return idempotencyService.deserialize(cached.get().responseJson(), BookingDto.class);
            }
        }

        WaitingListEntry preview = waitingListRepository.findWithDetailsById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Waiting-list entry not found."));

        if (!preview.getUser().getId().equals(actor.getId())) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You can only accept your own waiting-list offers.");
        }

        // Acquire lock on the parent Resource first
        Resource resource = resourceRepository.findByIdForUpdate(preview.getResource().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));

        // Re-check idempotency AFTER acquiring the resource lock (handles simultaneous identical retries cleanly)
        if (idempotencyKey != null) {
            var cached = idempotencyService.lookup(idempotencyKey, actor.getId(), "WAITLIST_ACCEPT", reqHash);
            if (cached.isPresent()) {
                return idempotencyService.deserialize(cached.get().responseJson(), BookingDto.class);
            }
        }

        WaitingListEntry entry = waitingListRepository.findWithDetailsById(entryId)
                .orElseThrow(() -> new ResourceNotFoundException("Waiting-list entry not found."));

        if (entry.getStatus() != WaitingListStatus.OFFERED) {
            throw new BadRequestException("This waiting-list request does not have an active offer.");
        }

        Instant now = Instant.now();
        if (entry.getOfferExpiresAt() == null || !entry.getOfferExpiresAt().isAfter(now)) {
            expireSingleOfferLocked(entry, resource, now);
            throw new SlotSyncException(HttpStatus.GONE,
                    "This waiting-list offer has expired and been offered to the next eligible user.");
        }

        // Re-verify conflict excluding this entry's own offer hold (also revalidates resource active, hours, blackouts, capacity)
        ConflictResult check = verifySlotAvailableExcludingOffer(resource, entry);
        if (check.hasConflict()) {
            throw new BookingConflictException("This slot is no longer available: " + check.message());
        }

        if (bookingRepository.existsUserOverlapOnResource(
                actor.getId(), resource.getId(), CAPACITY_STATUSES, entry.getStartDateTime(), entry.getEndDateTime())) {
            throw new BookingConflictException("You already have an overlapping active booking for this resource.");
        }

        BookingStatus initialStatus = resource.isRequiresApproval()
                ? BookingStatus.PENDING_APPROVAL
                : BookingStatus.CONFIRMED;

        Booking booking = Booking.builder()
                .bookingReference(generateReference())
                .resource(resource)
                .user(actor)
                .bookingDate(entry.getRequestedDate())
                .startTime(entry.getRequestedStartTime())
                .endTime(entry.getRequestedEndTime())
                .startDateTime(entry.getStartDateTime())
                .endDateTime(entry.getEndDateTime())
                .purpose(entry.getPurpose())
                .attendeeCount(entry.getSeatsRequested())
                .seatsReserved(entry.getSeatsRequested())
                .status(initialStatus)
                .qrToken(UUID.randomUUID().toString())
                .waitingListId(entry.getId())
                .build();
        booking = bookingRepository.save(booking);

        entry.setStatus(WaitingListStatus.ACCEPTED);
        entry.setAcceptedBooking(booking);
        entry.setActiveKey(null);
        entry.setOfferExpiresAt(null);
        waitingListRepository.save(entry);

        notificationService.sendIdempotent(
                actor,
                initialStatus == BookingStatus.CONFIRMED ? NotificationType.BOOKING_CONFIRMED : NotificationType.BOOKING_PENDING,
                "Waitlist Offer Accepted: " + resource.getName(),
                "Your reservation " + booking.getBookingReference() + " for " + booking.getBookingDate()
                        + " (" + booking.getStartTime() + " - " + booking.getEndTime() + ") is now "
                        + initialStatus.name().replace('_', ' ').toLowerCase() + ".",
                "BOOKING",
                booking.getId(),
                "WL_ACCEPT:" + entry.getId()
        );

        auditLogService.record(actor, "WAITING_LIST_OFFER_ACCEPTED", "BOOKING", String.valueOf(booking.getId()),
                "Converted waitlist #" + entry.getId() + " to booking " + booking.getBookingReference(), ipAddress);

        BookingDto dto = mapper.toBookingDto(booking);
        if (idempotencyKey != null) {
            idempotencyService.store(idempotencyKey, actor.getId(), "WAITLIST_ACCEPT", reqHash, 200, dto);
        }
        return dto;
    }

    /**
     * Finds and offers freed capacity for the given window using Algorithm B weighted ranking.
     * Caller MUST already hold a PESSIMISTIC_WRITE lock on {@code resource}.
     */
    @Transactional
    public Optional<WaitingListEntry> promoteNextForWindow(Resource resource,
                                                           LocalDateTime windowStart,
                                                           LocalDateTime windowEnd) {
        if (resource.getStatus() != ResourceStatus.ACTIVE) {
            return Optional.empty();
        }
        Instant now = Instant.now();
        List<WaitingListEntry> eligible = waitingListRepository.findEligibleForWindow(
                resource.getId(), WaitingListStatus.WAITING, windowStart, windowEnd);
        if (eligible.isEmpty()) {
            return Optional.empty();
        }

        // Refresh dynamic priority scores with latest wait time & fairness stats
        Map<Long, WaitingListEntry> byId = new HashMap<>();
        List<WaitingCandidate> candidates = new ArrayList<>();
        for (WaitingListEntry e : eligible) {
            if (!e.getStartDateTime().isAfter(LocalDateTime.now(campusClock)) || !e.getUser().isActive()) {
                e.setStatus(WaitingListStatus.EXPIRED);
                e.setActiveKey(null);
                waitingListRepository.save(e);
                continue;
            }
            long recent = countRecentBookings(e.getUser().getId());
            WaitingCandidate wc = new WaitingCandidate(
                    e.getId(), e.getCreatedAt(), e.getUrgencyLevel(), e.getPreviousFailedAttempts(), recent);
            ScoreBreakdown bd = priorityAlgorithm.score(wc, now);
            e.setFairnessAdjustmentScore(bd.fairnessScore());
            e.setPriorityScore(bd.totalScore());
            waitingListRepository.save(e);
            candidates.add(wc);
            byId.put(e.getId(), e);
        }

        List<WaitingCandidate> ranked = priorityAlgorithm.rank(candidates, now);
        for (WaitingCandidate candidate : ranked) {
            WaitingListEntry entry = byId.get(candidate.id());
            // Skip candidates who already hold an overlapping active booking on the same resource
            if (bookingRepository.existsUserOverlapOnResource(
                    entry.getUser().getId(), resource.getId(), CAPACITY_STATUSES,
                    entry.getStartDateTime(), entry.getEndDateTime())) {
                continue;
            }
            ConflictResult check = verifySlotAvailableExcludingOffer(resource, entry);
            if (!check.hasConflict()) {
                int expiryMinutes = siteSettingsService.getOfferExpiryMinutes();
                Instant expiresAt = now.plus(expiryMinutes, ChronoUnit.MINUTES);
                entry.setStatus(WaitingListStatus.OFFERED);
                entry.setOfferExpiresAt(expiresAt);
                entry.setOfferNotifiedAt(now);
                waitingListRepository.save(entry);

                notificationService.sendIdempotent(
                        entry.getUser(),
                        NotificationType.WAITING_LIST_OFFER,
                        "Slot Available! Offer for " + resource.getName(),
                        "A spot opened for " + entry.getRequestedDate() + " (" + entry.getRequestedStartTime()
                                + " - " + entry.getRequestedEndTime() + "). Accept within " + expiryMinutes
                                + " minutes before the offer passes to the next person.",
                        "WAITING_LIST",
                        entry.getId(),
                        "WL_OFFER:" + entry.getId() + ":" + expiresAt.getEpochSecond()
                );

                auditLogService.record(null, "WAITING_LIST_OFFERED", "WAITING_LIST", String.valueOf(entry.getId()),
                        "Offered " + resource.getCode() + " to " + entry.getUser().getEmail()
                                + " (score=" + entry.getPriorityScore() + ", expires=" + expiresAt + ")", null);
                return Optional.of(entry);
            } else {
                // Increment failed attempt count so future fairness rewards persistently blocked requests
                entry.setPreviousFailedAttempts(entry.getPreviousFailedAttempts() + 1);
                waitingListRepository.save(entry);
            }
        }
        return Optional.empty();
    }

    /**
     * Scheduled job entry point: expires overdue offers and promotes the next eligible candidate.
     */
    @Transactional
    public int expireOverdueOffers() {
        Instant now = Instant.now();
        List<WaitingListEntry> expired = waitingListRepository.findExpiredOffers(now);
        int processed = 0;
        for (WaitingListEntry e : expired) {
            Resource resource = resourceRepository.findByIdForUpdate(e.getResource().getId()).orElse(null);
            if (resource == null) continue;
            WaitingListEntry fresh = waitingListRepository.findWithDetailsById(e.getId()).orElse(null);
            if (fresh != null && fresh.getStatus() == WaitingListStatus.OFFERED
                    && fresh.getOfferExpiresAt() != null && !fresh.getOfferExpiresAt().isAfter(now)) {
                expireSingleOfferLocked(fresh, resource, now);
                processed++;
            }
        }
        return processed;
    }

    private void expireSingleOfferLocked(WaitingListEntry entry, Resource resource, Instant now) {
        entry.setStatus(WaitingListStatus.EXPIRED);
        entry.setActiveKey(null);
        entry.setOfferExpiresAt(null);
        waitingListRepository.save(entry);

        notificationService.sendIdempotent(
                entry.getUser(),
                NotificationType.WAITING_LIST_EXPIRED,
                "Waiting-List Offer Expired: " + resource.getName(),
                "Your temporary offer for " + entry.getRequestedDate() + " (" + entry.getRequestedStartTime()
                        + " - " + entry.getRequestedEndTime() + ") expired without acceptance and moved to the next request.",
                "WAITING_LIST",
                entry.getId(),
                "WL_EXPIRED:" + entry.getId()
        );

        auditLogService.record(null, "WAITING_LIST_EXPIRED", "WAITING_LIST", String.valueOf(entry.getId()),
                "Expired offer for " + entry.getUser().getEmail() + " on " + resource.getCode(), null);

        promoteNextForWindow(resource, entry.getStartDateTime(), entry.getEndDateTime());
    }

    private ConflictResult verifySlotAvailableExcludingOffer(Resource resource, WaitingListEntry target) {
        LocalDateTime dayStart = target.getRequestedDate().atStartOfDay();
        LocalDateTime dayEnd = target.getRequestedDate().plusDays(1).atStartOfDay();

        OperatingWindow window = scheduleRepository.findByResourceIdAndDayOfWeek(
                        resource.getId(), target.getRequestedDate().getDayOfWeek())
                .map(s -> new OperatingWindow(s.isClosed(), s.getOpenTime(), s.getCloseTime()))
                .orElse(null);

        List<OccupiedInterval> occupied = new ArrayList<>();
        bookingRepository.findOverlappingByStatuses(resource.getId(), CAPACITY_STATUSES, dayStart, dayEnd)
                .forEach(b -> occupied.add(new OccupiedInterval(
                        b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved(), "BOOKING", b.getBookingReference())));
        waitingListRepository.findActiveOffersOverlapping(resource.getId(), Instant.now(), dayStart, dayEnd)
                .stream()
                .filter(w -> !w.getId().equals(target.getId()))
                .forEach(w -> occupied.add(new OccupiedInterval(
                        w.getStartDateTime(), w.getEndDateTime(), w.getSeatsRequested(), "WAITLIST_OFFER", "WL-" + w.getId())));

        List<OccupiedInterval> blocks = blockedSlotRepository.findOverlapping(resource.getId(), dayStart, dayEnd).stream()
                .map(b -> new OccupiedInterval(b.getStartDateTime(), b.getEndDateTime(), resource.getCapacity(), "BLOCKED", b.getReason()))
                .toList();

        ResourceRules rules = new ResourceRules(
                resource.getStatus(), resource.getBookingMode(), resource.getCapacity(),
                resource.getMinBookingMinutes(), resource.getMaxBookingMinutes(),
                resource.getSlotIncrementMinutes(), resource.getMaxAdvanceDays()
        );
        return conflictDetectionAlgorithm.evaluate(
                target.getStartDateTime(), target.getEndDateTime(), target.getSeatsRequested(),
                rules, window, occupied, blocks, LocalDateTime.now(campusClock));
    }

    private int computeQueuePosition(WaitingListEntry entry) {
        List<WaitingListEntry> peers = waitingListRepository.findEligibleForWindow(
                entry.getResource().getId(), WaitingListStatus.WAITING,
                entry.getStartDateTime(), entry.getEndDateTime());
        for (int i = 0; i < peers.size(); i++) {
            if (peers.get(i).getId().equals(entry.getId())) {
                return i + 1;
            }
        }
        return peers.size() + 1;
    }

    private long countRecentBookings(Long userId) {
        LocalDateTime thirtyDaysAgo = LocalDateTime.now(campusClock).minusDays(30);
        return bookingRepository.countByUserIdAndStatusInAndStartDateTimeAfter(
                userId, FAIRNESS_STATUSES, thirtyDaysAgo);
    }

    private String generateReference() {
        return "SYN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}

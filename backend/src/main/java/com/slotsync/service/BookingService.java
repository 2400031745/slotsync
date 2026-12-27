package com.slotsync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.algorithm.AlternativeSlotRecommendationAlgorithm;
import com.slotsync.algorithm.AlternativeSlotRecommendationAlgorithm.AlternativeSlot;
import com.slotsync.algorithm.ConflictDetectionAlgorithm;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ConflictResult;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ConflictType;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OccupiedInterval;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OperatingWindow;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ResourceRules;
import com.slotsync.dto.booking.BookingDtos.*;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.BookingConflictException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class BookingService {

    private static final List<BookingStatus> CAPACITY_STATUSES = List.of(
            BookingStatus.PENDING_APPROVAL, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN);

    private final BookingRepository bookingRepository;
    private final ResourceRepository resourceRepository;
    private final ResourceScheduleRepository scheduleRepository;
    private final BlockedSlotRepository blockedSlotRepository;
    private final WaitingListRepository waitingListRepository;
    private final ResourceService resourceService;
    private final WaitingListService waitingListService;
    private final CampusHubService campusHubService;
    private final ConflictDetectionAlgorithm conflictDetectionAlgorithm;
    private final AlternativeSlotRecommendationAlgorithm alternativeSlotAlgorithm;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;
    private final SiteSettingsService siteSettingsService;
    private final IdempotencyService idempotencyService;
    private final ObjectMapper objectMapper;
    private final Clock campusClock;
    private final SlotSyncMapper mapper;

    private static final int MAX_RECURRING_OCCURRENCES = 12;

    /**
     * Transactional booking creation serialized per-resource via PESSIMISTIC_WRITE lock
     * (`SELECT ... FOR UPDATE`) to eliminate double-booking race conditions.
     * Supports durable Idempotency-Key retries.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BookingDto createBooking(CreateBookingRequest req, User user, String ipAddress) {
        return createBooking(req, user, ipAddress, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BookingDto createBooking(CreateBookingRequest req, User user, String ipAddress, String rawIdempotencyKey) {
        if (!user.isActive()) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "Your account has been deactivated.");
        }
        String idempotencyKey = idempotencyService.normalizeKey(rawIdempotencyKey);
        String reqHash = null;
        if (idempotencyKey != null) {
            Map<String, Object> fingerprint = new LinkedHashMap<>();
            fingerprint.put("resourceId", req.resourceId());
            fingerprint.put("bookingDate", req.bookingDate().toString());
            fingerprint.put("startTime", req.startTime().toString());
            fingerprint.put("endTime", req.endTime().toString());
            fingerprint.put("purpose", req.purpose().trim());
            fingerprint.put("attendeeCount", req.attendeeCount());
            fingerprint.put("seatsRequested", req.seatsRequested());
            reqHash = idempotencyService.hashPayload(fingerprint);

            var cached = idempotencyService.lookup(idempotencyKey, user.getId(), "BOOKING_CREATE", reqHash);
            if (cached.isPresent()) {
                return idempotencyService.deserialize(cached.get().responseJson(), BookingDto.class);
            }
        }

        // Acquire row-level lock on the target Resource FIRST so subsequent reads
        // (under READ_COMMITTED) always observe the latest committed bookings.
        Resource resource = resourceRepository.findByIdForUpdate(req.resourceId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));

        // Re-check idempotency after acquiring the resource lock so simultaneous retries collapse cleanly
        if (idempotencyKey != null) {
            var cached = idempotencyService.lookup(idempotencyKey, user.getId(), "BOOKING_CREATE", reqHash);
            if (cached.isPresent()) {
                return idempotencyService.deserialize(cached.get().responseJson(), BookingDto.class);
            }
        }

        if (siteSettingsService.isBooleanEnabled("maintenance_mode", false) && user.getRole() != Role.DEV) {
            String msg = siteSettingsService.getStringSetting("maintenance_message",
                    "SlotSync is undergoing scheduled maintenance. Please try again later.");
            throw new SlotSyncException(HttpStatus.SERVICE_UNAVAILABLE, msg);
        }
        LocalDateTime start = LocalDateTime.of(req.bookingDate(), req.startTime());
        LocalDateTime end = LocalDateTime.of(req.bookingDate(), req.endTime());
        LocalDateTime now = LocalDateTime.now(campusClock);

        int seatsRequested = resource.getBookingMode() == BookingMode.EXCLUSIVE
                ? resource.getCapacity()
                : (req.seatsRequested() != null ? req.seatsRequested() : 1);
        int attendees = req.attendeeCount() != null ? req.attendeeCount() : seatsRequested;
        if (attendees > resource.getCapacity()) {
            throw new BadRequestException("Attendee count cannot exceed resource capacity of " + resource.getCapacity() + ".");
        }

        List<ResourceSchedule> schedules = scheduleRepository.findByResourceIdOrderByDayOfWeekAsc(resource.getId());
        Map<DayOfWeek, OperatingWindow> scheduleMap = resourceService.toOperatingWindowMap(schedules);
        OperatingWindow dayWindow = scheduleMap.get(req.bookingDate().getDayOfWeek());

        LocalDateTime scanStart = req.bookingDate().atStartOfDay();
        LocalDateTime scanEnd = req.bookingDate().plusDays(8).atStartOfDay();

        List<Booking> bookings = bookingRepository.findOverlappingByStatuses(
                resource.getId(), CAPACITY_STATUSES, scanStart, scanEnd);
        List<WaitingListEntry> activeOffers = waitingListRepository.findActiveOffersOverlapping(
                resource.getId(), Instant.now(), scanStart, scanEnd);
        List<BlockedSlot> blockedSlots = blockedSlotRepository.findOverlapping(
                resource.getId(), scanStart, scanEnd);

        List<OccupiedInterval> occupied = new ArrayList<>();
        bookings.forEach(b -> occupied.add(new OccupiedInterval(
                b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved(), "BOOKING", b.getBookingReference())));
        activeOffers.forEach(w -> occupied.add(new OccupiedInterval(
                w.getStartDateTime(), w.getEndDateTime(), w.getSeatsRequested(), "WAITLIST_OFFER", "WL-" + w.getId())));

        List<OccupiedInterval> blockedIntervals = blockedSlots.stream()
                .map(b -> new OccupiedInterval(b.getStartDateTime(), b.getEndDateTime(),
                        resource.getCapacity(), "BLOCKED", b.getReason()))
                .toList();

        ResourceRules rules = new ResourceRules(
                resource.getStatus(), resource.getBookingMode(), resource.getCapacity(),
                resource.getMinBookingMinutes(), resource.getMaxBookingMinutes(),
                resource.getSlotIncrementMinutes(), resource.getMaxAdvanceDays()
        );

        ConflictResult conflict = conflictDetectionAlgorithm.evaluate(
                start, end, seatsRequested, rules, dayWindow, occupied, blockedIntervals, now);

        if (conflict.hasConflict()) {
            boolean waitlistEligible = conflict.conflictType() == ConflictType.BOOKING_OVERLAP
                    || conflict.conflictType() == ConflictType.CAPACITY_EXCEEDED;
            List<AlternativeSlot> alternatives = List.of();
            if (start.isBefore(end) && resource.getStatus() == ResourceStatus.ACTIVE) {
                alternatives = alternativeSlotAlgorithm.recommend(
                        start, end, seatsRequested, rules, scheduleMap, occupied, blockedIntervals, now);
            }
            ConflictPayload payload = new ConflictPayload(
                    conflict.conflictType().name(),
                    conflict.message(),
                    conflict.peakUsedCapacity(),
                    conflict.availableCapacity(),
                    waitlistEligible,
                    alternatives
            );
            throw new BookingConflictException(conflict.message(), payload);
        }

        // Prevent the same user from holding overlapping duplicate bookings on the same resource
        if (bookingRepository.existsUserOverlapOnResource(
                user.getId(), resource.getId(), CAPACITY_STATUSES, start, end)) {
            ConflictPayload payload = new ConflictPayload(
                    ConflictType.BOOKING_OVERLAP.name(),
                    "You already have an active reservation for this resource during the selected time window.",
                    seatsRequested,
                    conflict.availableCapacity(),
                    false,
                    alternativeSlotAlgorithm.recommend(
                            start, end, seatsRequested, rules, scheduleMap, occupied, blockedIntervals, now)
            );
            throw new BookingConflictException(payload.explanation(), payload);
        }

        BookingStatus status = resource.isRequiresApproval()
                ? BookingStatus.PENDING_APPROVAL
                : BookingStatus.CONFIRMED;

        Booking booking = Booking.builder()
                .bookingReference(generateReference())
                .resource(resource)
                .user(user)
                .bookingDate(req.bookingDate())
                .startTime(req.startTime())
                .endTime(req.endTime())
                .startDateTime(start)
                .endDateTime(end)
                .purpose(req.purpose().trim())
                .attendeeCount(attendees)
                .seatsReserved(seatsRequested)
                .status(status)
                .qrToken(UUID.randomUUID().toString())
                .build();
        booking = bookingRepository.save(booking);

        String notifTitle = status == BookingStatus.CONFIRMED
                ? "Booking Confirmed: " + resource.getName()
                : "Booking Submitted for Approval: " + resource.getName();
        String notifMessage = "Reference " + booking.getBookingReference() + " on " + booking.getBookingDate()
                + " from " + booking.getStartTime() + " to " + booking.getEndTime() + ".";
        notificationService.sendIdempotent(
                user,
                status == BookingStatus.CONFIRMED ? NotificationType.BOOKING_CONFIRMED : NotificationType.BOOKING_PENDING,
                notifTitle,
                notifMessage,
                "BOOKING",
                booking.getId(),
                "BOOKING_CREATE:" + booking.getId()
        );

        auditLogService.record(user, "BOOKING_CREATED", "BOOKING", String.valueOf(booking.getId()),
                booking.getBookingReference() + " on " + resource.getCode() + " (" + status + ")", ipAddress);

        BookingDto dto = mapper.toBookingDto(booking);
        if (idempotencyKey != null) {
            idempotencyService.store(idempotencyKey, user.getId(), "BOOKING_CREATE", reqHash, 201, dto);
        }
        return dto;
    }

    /**
     * Previews weekly recurring bookings for Faculty/Admin/DEV without mutating DB state.
     */
    @Transactional(readOnly = true)
    public RecurringPreviewResponse previewRecurringBooking(RecurringBookingRequest req) {
        Resource resource = resourceRepository.findWithDetailsById(req.resourceId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        List<LocalDate> dates = expandWeeklyDates(req.startDate(), req.endDate());
        int seats = resource.getBookingMode() == BookingMode.EXCLUSIVE
                ? resource.getCapacity()
                : (req.seatsRequested() != null ? req.seatsRequested() : 1);
        List<RecurringOccurrencePreview> previews = evaluateRecurringDates(resource, dates, req, seats);
        boolean allOk = previews.stream().allMatch(RecurringOccurrencePreview::available);
        return new RecurringPreviewResponse(previews.size(), allOk, previews);
    }

    /**
     * All-or-nothing weekly recurring booking series serialized on the parent Resource row lock.
     * Rolls back cleanly with a conflict report if any single occurrence conflicts.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public List<BookingDto> createRecurringBooking(RecurringBookingRequest req, User user, String ipAddress) {
        if (!user.isActive()) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "Your account has been deactivated.");
        }
        if (siteSettingsService.isBooleanEnabled("maintenance_mode", false) && user.getRole() != Role.DEV) {
            String msg = siteSettingsService.getStringSetting("maintenance_message",
                    "SlotSync is undergoing scheduled maintenance. Please try again later.");
            throw new SlotSyncException(HttpStatus.SERVICE_UNAVAILABLE, msg);
        }

        List<LocalDate> dates = expandWeeklyDates(req.startDate(), req.endDate());
        Resource resource = resourceRepository.findByIdForUpdate(req.resourceId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));

        int seats = resource.getBookingMode() == BookingMode.EXCLUSIVE
                ? resource.getCapacity()
                : (req.seatsRequested() != null ? req.seatsRequested() : 1);
        int attendees = req.attendeeCount() != null ? req.attendeeCount() : seats;
        if (attendees > resource.getCapacity()) {
            throw new BadRequestException("Attendee count cannot exceed resource capacity of " + resource.getCapacity() + ".");
        }

        List<RecurringOccurrencePreview> previews = evaluateRecurringDates(resource, dates, req, seats);
        for (RecurringOccurrencePreview preview : previews) {
            if (preview.available()) {
                LocalDateTime s = LocalDateTime.of(preview.date(), req.startTime());
                LocalDateTime e = LocalDateTime.of(preview.date(), req.endTime());
                if (bookingRepository.existsUserOverlapOnResource(user.getId(), resource.getId(), CAPACITY_STATUSES, s, e)) {
                    throw new BookingConflictException(
                            "Recurring series conflict on " + preview.date() + ": you already have an active reservation during this time.",
                            new RecurringPreviewResponse(previews.size(), false, previews)
                    );
                }
            }
        }
        boolean anyConflict = previews.stream().anyMatch(p -> !p.available());
        if (anyConflict) {
            RecurringOccurrencePreview first = previews.stream().filter(p -> !p.available()).findFirst().orElseThrow();
            throw new BookingConflictException(
                    "Recurring series aborted (all-or-nothing): conflict on " + first.date() + " — " + first.message(),
                    new RecurringPreviewResponse(previews.size(), false, previews)
            );
        }

        String groupId = "REC-" + UUID.randomUUID().toString().substring(0, 10).toUpperCase();
        BookingStatus status = resource.isRequiresApproval() ? BookingStatus.PENDING_APPROVAL : BookingStatus.CONFIRMED;
        List<BookingDto> created = new ArrayList<>();
        for (LocalDate d : dates) {
            Booking b = Booking.builder()
                    .bookingReference(generateReference())
                    .resource(resource)
                    .user(user)
                    .bookingDate(d)
                    .startTime(req.startTime())
                    .endTime(req.endTime())
                    .startDateTime(LocalDateTime.of(d, req.startTime()))
                    .endDateTime(LocalDateTime.of(d, req.endTime()))
                    .purpose(req.purpose().trim())
                    .attendeeCount(attendees)
                    .seatsReserved(seats)
                    .status(status)
                    .qrToken(UUID.randomUUID().toString())
                    .recurrenceGroupId(groupId)
                    .build();
            b = bookingRepository.save(b);
            created.add(mapper.toBookingDto(b));
        }

        notificationService.sendIdempotent(
                user,
                status == BookingStatus.CONFIRMED ? NotificationType.BOOKING_CONFIRMED : NotificationType.BOOKING_PENDING,
                "Recurring Series Created: " + resource.getName(),
                created.size() + " weekly reservations (" + req.startDate() + " to " + req.endDate()
                        + ", " + req.startTime() + "-" + req.endTime() + ") created under series " + groupId + ".",
                "BOOKING",
                created.get(0).id(),
                "REC_CREATE:" + groupId
        );
        auditLogService.record(user, "RECURRING_BOOKING_CREATED", "BOOKING", groupId,
                created.size() + " occurrences on " + resource.getCode() + " (" + status + ")", ipAddress);
        return created;
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingDto> getMyBookings(Long userId, String tab, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Collection<BookingStatus> statuses = resolveTabStatuses(tab);
        Page<Booking> result = bookingRepository.findUserBookings(
                userId, statuses, null, null, PageRequest.of(Math.max(0, page), safeSize));
        return PageResponse.from(result.map(mapper::toBookingDto));
    }

    @Transactional(readOnly = true)
    public BookingDto getBookingById(Long bookingId, User viewer) {
        Booking booking = bookingRepository.findWithDetailsById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));
        if (!booking.getUser().getId().equals(viewer.getId()) && !viewer.getRole().isStaffOrAbove()) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You do not have permission to view this booking.");
        }
        return mapper.toBookingDto(booking);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BookingDto cancelBooking(Long bookingId, CancelBookingRequest req, User actor, String ipAddress) {
        Booking preview = bookingRepository.findWithDetailsById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));

        boolean isOwner = preview.getUser().getId().equals(actor.getId());
        boolean isAdmin = actor.getRole().isStaffOrAbove();
        if (!isOwner && !isAdmin) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You do not have permission to cancel this booking.");
        }

        // Lock parent Resource so freed capacity immediately and safely allocates to waiting list
        Resource resource = resourceRepository.findByIdForUpdate(preview.getResource().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));

        if (!booking.getStatus().isCancellable()) {
            throw new BadRequestException("Cannot cancel a booking with status " + booking.getStatus() + ".");
        }

        booking.setStatus(BookingStatus.CANCELLED);
        booking.setCancelledAt(Instant.now());
        booking.setCancelledBy(actor);
        booking.setCancellationReason(
                req != null && req.reason() != null && !req.reason().isBlank()
                        ? req.reason().trim()
                        : (isAdmin ? "Cancelled by administrator" : "Cancelled by user")
        );
        booking = bookingRepository.save(booking);

        notificationService.sendIdempotent(
                booking.getUser(),
                NotificationType.BOOKING_CANCELLED,
                "Booking Cancelled: " + resource.getName(),
                "Your booking " + booking.getBookingReference() + " on " + booking.getBookingDate()
                        + " (" + booking.getStartTime() + " - " + booking.getEndTime() + ") has been cancelled. Reason: "
                        + booking.getCancellationReason(),
                "BOOKING",
                booking.getId(),
                "BOOKING_CANCEL:" + booking.getId()
        );

        auditLogService.record(actor, "BOOKING_CANCELLED", "BOOKING", String.valueOf(booking.getId()),
                booking.getBookingReference() + " reason=" + booking.getCancellationReason(), ipAddress);

        // Immediately detect freed capacity & create temporary waiting-list offer
        waitingListService.promoteNextForWindow(resource, booking.getStartDateTime(), booking.getEndDateTime());

        // Cross-module: auto-cancel any linked campus event and alert RSVP'd students
        campusHubService.handleBookingCancelled(booking.getId());

        return mapper.toBookingDto(booking);
    }

    @Transactional
    public BookingDto approveBooking(Long bookingId, User admin, String ipAddress) {
        Booking preview = bookingRepository.findWithDetailsById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));
        // Lock parent Resource FIRST to match global lock ordering across all booking mutations
        resourceRepository.findByIdForUpdate(preview.getResource().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));
        if (booking.getStatus() != BookingStatus.PENDING_APPROVAL) {
            throw new BadRequestException("Only bookings pending approval can be approved.");
        }
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setApprovedBy(admin);
        booking.setApprovedAt(Instant.now());
        booking = bookingRepository.save(booking);

        notificationService.sendIdempotent(
                booking.getUser(),
                NotificationType.BOOKING_APPROVED,
                "Booking Approved: " + booking.getResource().getName(),
                "Your reservation " + booking.getBookingReference() + " on " + booking.getBookingDate()
                        + " has been approved. Your QR pass is ready.",
                "BOOKING",
                booking.getId(),
                "BOOKING_APPROVE:" + booking.getId()
        );

        auditLogService.record(admin, "BOOKING_APPROVED", "BOOKING", String.valueOf(booking.getId()),
                "Approved " + booking.getBookingReference(), ipAddress);
        return mapper.toBookingDto(booking);
    }

    @Transactional
    public BookingDto rejectBooking(Long bookingId, RejectBookingRequest req, User admin, String ipAddress) {
        Booking preview = bookingRepository.findWithDetailsById(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));
        Resource resource = resourceRepository.findByIdForUpdate(preview.getResource().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));

        if (booking.getStatus() != BookingStatus.PENDING_APPROVAL) {
            throw new BadRequestException("Only bookings pending approval can be rejected.");
        }
        booking.setStatus(BookingStatus.REJECTED);
        booking.setCancellationReason(req.reason().trim());
        booking.setCancelledBy(admin);
        booking.setCancelledAt(Instant.now());
        booking = bookingRepository.save(booking);

        notificationService.sendIdempotent(
                booking.getUser(),
                NotificationType.BOOKING_REJECTED,
                "Booking Rejected: " + resource.getName(),
                "Your request " + booking.getBookingReference() + " was rejected. Reason: " + req.reason(),
                "BOOKING",
                booking.getId(),
                "BOOKING_REJECT:" + booking.getId()
        );

        auditLogService.record(admin, "BOOKING_REJECTED", "BOOKING", String.valueOf(booking.getId()),
                "Rejected " + booking.getBookingReference() + ": " + req.reason(), ipAddress);

        waitingListService.promoteNextForWindow(resource, booking.getStartDateTime(), booking.getEndDateTime());
        campusHubService.handleBookingCancelled(booking.getId());
        return mapper.toBookingDto(booking);
    }

    @Transactional
    public BookingDto checkInByQr(String qrToken, User actor, String ipAddress) {
        Booking booking = bookingRepository.findByQrTokenForUpdate(qrToken.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Invalid QR check-in token."));

        boolean isOwner = booking.getUser().getId().equals(actor.getId());
        boolean isAdmin = actor.getRole().isStaffOrAbove();
        if (!isOwner && !isAdmin) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You cannot check in for another user's booking.");
        }
        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new BadRequestException("Only confirmed bookings can be checked in (current status: " + booking.getStatus() + ").");
        }

        // Enforce check-in window strictly in campus time (IST): [start - 15 min, end]
        LocalDateTime now = LocalDateTime.now(campusClock);
        LocalDateTime earliest = booking.getStartDateTime().minusMinutes(15);
        LocalDateTime latest = booking.getEndDateTime();
        if (now.isBefore(earliest)) {
            throw new BadRequestException(
                    "Check-in opens 15 minutes before the slot starts (from "
                            + earliest.toLocalDate() + " " + earliest.toLocalTime() + " IST).");
        }
        if (now.isAfter(latest)) {
            throw new BadRequestException(
                    "The check-in window for this reservation closed at "
                            + latest.toLocalDate() + " " + latest.toLocalTime() + " IST.");
        }

        booking.setStatus(BookingStatus.CHECKED_IN);
        booking.setCheckedInAt(Instant.now());
        booking = bookingRepository.save(booking);

        auditLogService.record(actor, "BOOKING_CHECKED_IN", "BOOKING", String.valueOf(booking.getId()),
                "QR check-in completed for " + booking.getBookingReference(), ipAddress);
        return mapper.toBookingDto(booking);
    }

    /**
     * Authorized QR Scanner verify/check-in for Faculty/Admin/DEV desk operators.
     * Never logs raw QR tokens and returns minimal non-PII verification metadata.
     */
    @Transactional(readOnly = true)
    public ScannerResultDto verifyForScanner(String rawCode) {
        Optional<Booking> opt = findBookingByScannerCode(rawCode);
        if (opt.isEmpty()) {
            return notFoundScannerResult("No booking matches the scanned QR pass or reference.");
        }
        Booking b = opt.get();
        return buildScannerResult(b, false);
    }

    @Transactional
    public ScannerResultDto checkInForScanner(String rawCode, User operator, String ipAddress) {
        Optional<Booking> previewOpt = findBookingByScannerCode(rawCode);
        if (previewOpt.isEmpty()) {
            auditLogService.record(operator, "SCANNER_CHECKIN_MISS", "BOOKING", null,
                    "Scanner lookup failed (token omitted)", ipAddress);
            return notFoundScannerResult("No booking matches the scanned QR pass or reference.");
        }
        Booking preview = previewOpt.get();
        resourceRepository.findByIdForUpdate(preview.getResource().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));
        Booking b = bookingRepository.findByIdForUpdate(preview.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Booking not found."));

        ScannerResultDto eval = buildScannerResult(b, false);
        if (!"VALID".equals(eval.outcome())) {
            auditLogService.record(operator, "SCANNER_CHECKIN_REJECTED", "BOOKING", String.valueOf(b.getId()),
                    "Ref " + b.getBookingReference() + " outcome=" + eval.outcome(), ipAddress);
            return eval;
        }

        b.setStatus(BookingStatus.CHECKED_IN);
        b.setCheckedInAt(Instant.now());
        b = bookingRepository.save(b);

        auditLogService.record(operator, "SCANNER_CHECKED_IN", "BOOKING", String.valueOf(b.getId()),
                "Desk check-in for " + b.getBookingReference(), ipAddress);
        return buildScannerResult(b, true);
    }

    private Optional<Booking> findBookingByScannerCode(String rawCode) {
        if (rawCode == null || rawCode.isBlank()) {
            return Optional.empty();
        }
        String trimmed = rawCode.trim();
        String tokenCandidate = trimmed;
        String refCandidate = trimmed;
        if (trimmed.startsWith("{")) {
            try {
                JsonNode node = objectMapper.readTree(trimmed);
                if (node.hasNonNull("token")) tokenCandidate = node.get("token").asText().trim();
                if (node.hasNonNull("ref")) refCandidate = node.get("ref").asText().trim();
            } catch (Exception ignored) {
                // fall back to raw lookup
            }
        }
        Optional<Booking> byToken = bookingRepository.findByQrToken(tokenCandidate);
        if (byToken.isPresent()) {
            return byToken;
        }
        return bookingRepository.findByBookingReferenceIgnoreCase(refCandidate);
    }

    private ScannerResultDto buildScannerResult(Booking b, boolean justCheckedIn) {
        String outcome;
        String message;
        LocalDateTime now = LocalDateTime.now(campusClock);
        LocalDateTime earliest = b.getStartDateTime().minusMinutes(15);
        LocalDateTime latest = b.getEndDateTime();

        if (justCheckedIn) {
            outcome = "CHECKED_IN";
            message = "Check-in confirmed successfully.";
        } else if (b.getStatus() == BookingStatus.CHECKED_IN) {
            outcome = "ALREADY_CHECKED_IN";
            message = "This reservation has already been checked in.";
        } else if (b.getStatus() == BookingStatus.CANCELLED || b.getStatus() == BookingStatus.REJECTED) {
            outcome = "CANCELLED";
            message = "This reservation was " + b.getStatus().name().toLowerCase() + " and cannot be checked in.";
        } else if (b.getStatus() == BookingStatus.PENDING_APPROVAL) {
            outcome = "PENDING_APPROVAL";
            message = "This reservation is still waiting for admin approval.";
        } else if (b.getStatus() == BookingStatus.COMPLETED || b.getStatus() == BookingStatus.NO_SHOW) {
            outcome = "EXPIRED";
            message = "This reservation is already closed (" + b.getStatus().name() + ").";
        } else if (now.isBefore(earliest)) {
            outcome = "TOO_EARLY";
            message = "Too early. Check-in opens at " + earliest.toLocalDate() + " " + earliest.toLocalTime() + " IST.";
        } else if (now.isAfter(latest)) {
            outcome = "EXPIRED";
            message = "Check-in window closed at " + latest.toLocalDate() + " " + latest.toLocalTime() + " IST.";
        } else {
            outcome = "VALID";
            message = "Pass is valid and ready for check-in.";
        }

        return new ScannerResultDto(
                outcome,
                message,
                b.getBookingReference(),
                b.getResource().getName(),
                b.getResource().getCode(),
                b.getResource().getBuilding(),
                b.getBookingDate(),
                b.getStartTime(),
                b.getEndTime(),
                b.getSeatsReserved(),
                b.getUser().getFullName(),
                b.getStatus(),
                b.getCheckedInAt()
        );
    }

    private ScannerResultDto notFoundScannerResult(String message) {
        return new ScannerResultDto("NOT_FOUND", message, null, null, null, null,
                null, null, null, 0, null, null, null);
    }

    private List<LocalDate> expandWeeklyDates(LocalDate startDate, LocalDate endDate) {
        if (startDate == null || endDate == null || endDate.isBefore(startDate)) {
            throw new BadRequestException("End date must be on or after start date.");
        }
        List<LocalDate> dates = new ArrayList<>();
        LocalDate cursor = startDate;
        while (!cursor.isAfter(endDate)) {
            dates.add(cursor);
            if (dates.size() > MAX_RECURRING_OCCURRENCES) {
                throw new BadRequestException("Recurring bookings support at most "
                        + MAX_RECURRING_OCCURRENCES + " weekly occurrences per series.");
            }
            cursor = cursor.plusWeeks(1);
        }
        return dates;
    }

    private List<RecurringOccurrencePreview> evaluateRecurringDates(
            Resource resource, List<LocalDate> dates, RecurringBookingRequest req, int seats) {
        List<ResourceSchedule> schedules = scheduleRepository.findByResourceIdOrderByDayOfWeekAsc(resource.getId());
        Map<DayOfWeek, OperatingWindow> scheduleMap = resourceService.toOperatingWindowMap(schedules);
        LocalDateTime now = LocalDateTime.now(campusClock);
        ResourceRules rules = new ResourceRules(
                resource.getStatus(), resource.getBookingMode(), resource.getCapacity(),
                resource.getMinBookingMinutes(), resource.getMaxBookingMinutes(),
                resource.getSlotIncrementMinutes(), resource.getMaxAdvanceDays()
        );
        LocalDateTime scanStart = dates.get(0).atStartOfDay();
        LocalDateTime scanEnd = dates.get(dates.size() - 1).plusDays(1).atStartOfDay();
        List<Booking> bookings = bookingRepository.findOverlappingByStatuses(
                resource.getId(), CAPACITY_STATUSES, scanStart, scanEnd);
        List<WaitingListEntry> activeOffers = waitingListRepository.findActiveOffersOverlapping(
                resource.getId(), Instant.now(), scanStart, scanEnd);
        List<BlockedSlot> blocks = blockedSlotRepository.findOverlapping(resource.getId(), scanStart, scanEnd);

        List<OccupiedInterval> occupied = new ArrayList<>();
        bookings.forEach(b -> occupied.add(new OccupiedInterval(
                b.getStartDateTime(), b.getEndDateTime(), b.getSeatsReserved(), "BOOKING", b.getBookingReference())));
        activeOffers.forEach(w -> occupied.add(new OccupiedInterval(
                w.getStartDateTime(), w.getEndDateTime(), w.getSeatsRequested(), "WAITLIST_OFFER", "WL-" + w.getId())));
        List<OccupiedInterval> blockedIntervals = blocks.stream()
                .map(b -> new OccupiedInterval(b.getStartDateTime(), b.getEndDateTime(), resource.getCapacity(), "BLOCKED", b.getReason()))
                .toList();

        List<RecurringOccurrencePreview> out = new ArrayList<>();
        for (LocalDate d : dates) {
            LocalDateTime s = LocalDateTime.of(d, req.startTime());
            LocalDateTime e = LocalDateTime.of(d, req.endTime());
            ConflictResult cr = conflictDetectionAlgorithm.evaluate(
                    s, e, seats, rules, scheduleMap.get(d.getDayOfWeek()), occupied, blockedIntervals, now);
            out.add(new RecurringOccurrencePreview(d, !cr.hasConflict(), cr.conflictType().name(), cr.message()));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public PageResponse<BookingDto> searchAdminBookings(
            BookingStatus status, Long resourceId, Long userId,
            LocalDate fromDate, LocalDate toDate, String search,
            int page, int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        String cleanSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        Page<Booking> result = bookingRepository.searchAllBookings(
                status, resourceId, userId, fromDate, toDate, cleanSearch,
                PageRequest.of(Math.max(0, page), safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
        );
        return PageResponse.from(result.map(mapper::toBookingDto));
    }

    private Collection<BookingStatus> resolveTabStatuses(String tab) {
        if (tab == null || tab.isBlank() || tab.equalsIgnoreCase("ALL")) {
            return null;
        }
        return switch (tab.toUpperCase()) {
            case "UPCOMING" -> List.of(BookingStatus.PENDING_APPROVAL, BookingStatus.CONFIRMED);
            case "ACTIVE" -> List.of(BookingStatus.CHECKED_IN, BookingStatus.CONFIRMED);
            case "COMPLETED" -> List.of(BookingStatus.COMPLETED);
            case "CANCELLED" -> List.of(BookingStatus.CANCELLED, BookingStatus.REJECTED, BookingStatus.NO_SHOW);
            default -> null;
        };
    }

    private String generateReference() {
        return "SYN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}

package com.slotsync.service;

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
    private final Clock campusClock;
    private final SlotSyncMapper mapper;

    /**
     * Transactional booking creation serialized per-resource via PESSIMISTIC_WRITE lock
     * (`SELECT ... FOR UPDATE`) to eliminate double-booking race conditions.
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public BookingDto createBooking(CreateBookingRequest req, User user, String ipAddress) {
        // Acquire row-level lock on the target Resource FIRST so subsequent reads
        // (under READ_COMMITTED) always observe the latest committed bookings.
        Resource resource = resourceRepository.findByIdForUpdate(req.resourceId())
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found."));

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

        return mapper.toBookingDto(booking);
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
            throw new BadRequestException("Only confirmed bookings can be checked in.");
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

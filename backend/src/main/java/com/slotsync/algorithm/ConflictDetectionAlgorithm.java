package com.slotsync.algorithm;

import com.slotsync.entity.BookingMode;
import com.slotsync.entity.ResourceStatus;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Algorithm A: Booking Conflict Detection.
 *
 * Overlap predicate for half-open intervals [s1, e1) and [s2, e2):
 *     s1 < e2 AND e1 > s2
 *
 * Supports both EXCLUSIVE resources (any overlap conflicts) and SHARED_CAPACITY
 * resources (sweep-line peak simultaneous seat utilization check).
 */
@Component
public class ConflictDetectionAlgorithm {

    public record OccupiedInterval(
            LocalDateTime start,
            LocalDateTime end,
            int seats,
            String source, // "BOOKING", "WAITLIST_OFFER", "BLOCKED"
            String reference
    ) {}

    public record OperatingWindow(
            boolean closed,
            LocalTime openTime,
            LocalTime closeTime
    ) {}

    public record ResourceRules(
            ResourceStatus status,
            BookingMode bookingMode,
            int capacity,
            int minBookingMinutes,
            int maxBookingMinutes,
            int slotIncrementMinutes,
            int maxAdvanceDays
    ) {}

    public enum ConflictType {
        NONE,
        INVALID_TIME_RANGE,
        PAST_SLOT,
        RESOURCE_UNAVAILABLE,
        OUTSIDE_OPERATING_HOURS,
        INVALID_DURATION,
        EXCEEDS_ADVANCE_WINDOW,
        MAINTENANCE_BLOCK,
        INVALID_CAPACITY,
        BOOKING_OVERLAP,
        CAPACITY_EXCEEDED
    }

    public record ConflictResult(
            boolean hasConflict,
            ConflictType conflictType,
            String message,
            int peakUsedCapacity,
            int availableCapacity,
            List<OccupiedInterval> conflictingIntervals
    ) {
        public static ConflictResult clear(int peakUsed, int capacity) {
            return new ConflictResult(false, ConflictType.NONE, "Slot is available.",
                    peakUsed, Math.max(0, capacity - peakUsed), List.of());
        }

        public static ConflictResult conflict(ConflictType type, String message,
                                              int peakUsed, int capacity,
                                              List<OccupiedInterval> conflicts) {
            return new ConflictResult(true, type, message, peakUsed,
                    Math.max(0, capacity - peakUsed), conflicts);
        }
    }

    private record SweepEvent(LocalDateTime time, int delta) {}

    public static boolean intervalsOverlap(LocalDateTime newStart, LocalDateTime newEnd,
                                           LocalDateTime existingStart, LocalDateTime existingEnd) {
        return newStart.isBefore(existingEnd) && newEnd.isAfter(existingStart);
    }

    public ConflictResult evaluate(
            LocalDateTime newStart,
            LocalDateTime newEnd,
            int requestedSeats,
            ResourceRules rules,
            OperatingWindow operatingWindow,
            List<OccupiedInterval> activeBookingsAndOffers,
            List<OccupiedInterval> blockedIntervals,
            LocalDateTime now
    ) {
        if (newStart == null || newEnd == null || !newStart.isBefore(newEnd)) {
            return ConflictResult.conflict(ConflictType.INVALID_TIME_RANGE,
                    "End time must be after start time.", 0, rules.capacity(), List.of());
        }

        if (!newStart.toLocalDate().equals(newEnd.toLocalDate())) {
            return ConflictResult.conflict(ConflictType.INVALID_TIME_RANGE,
                    "Reservations must start and end on the same calendar day.", 0, rules.capacity(), List.of());
        }

        if (newStart.isBefore(now)) {
            return ConflictResult.conflict(ConflictType.PAST_SLOT,
                    "Cannot book a time slot in the past.", 0, rules.capacity(), List.of());
        }

        if (rules.status() != ResourceStatus.ACTIVE) {
            return ConflictResult.conflict(ConflictType.RESOURCE_UNAVAILABLE,
                    "This resource is currently " + rules.status().name().toLowerCase() + " and cannot be booked.",
                    rules.capacity(), rules.capacity(), List.of());
        }

        LocalDate today = now.toLocalDate();
        if (newStart.toLocalDate().isAfter(today.plusDays(rules.maxAdvanceDays()))) {
            return ConflictResult.conflict(ConflictType.EXCEEDS_ADVANCE_WINDOW,
                    "Reservations can only be made up to " + rules.maxAdvanceDays() + " days in advance.",
                    0, rules.capacity(), List.of());
        }

        if (operatingWindow == null || operatingWindow.closed()) {
            return ConflictResult.conflict(ConflictType.OUTSIDE_OPERATING_HOURS,
                    "This resource is closed on " + newStart.getDayOfWeek().name().toLowerCase() + ".",
                    rules.capacity(), rules.capacity(), List.of());
        }

        if (newStart.toLocalTime().isBefore(operatingWindow.openTime())
                || newEnd.toLocalTime().isAfter(operatingWindow.closeTime())) {
            return ConflictResult.conflict(ConflictType.OUTSIDE_OPERATING_HOURS,
                    "Requested time must be within operating hours ("
                            + operatingWindow.openTime() + " - " + operatingWindow.closeTime() + ").",
                    rules.capacity(), rules.capacity(), List.of());
        }

        long durationMinutes = Duration.between(newStart, newEnd).toMinutes();
        if (durationMinutes < rules.minBookingMinutes() || durationMinutes > rules.maxBookingMinutes()) {
            return ConflictResult.conflict(ConflictType.INVALID_DURATION,
                    "Booking duration must be between " + rules.minBookingMinutes()
                            + " and " + rules.maxBookingMinutes() + " minutes.",
                    0, rules.capacity(), List.of());
        }

        if (rules.slotIncrementMinutes() > 0 && durationMinutes % rules.slotIncrementMinutes() != 0) {
            return ConflictResult.conflict(ConflictType.INVALID_DURATION,
                    "Booking duration must be a multiple of " + rules.slotIncrementMinutes() + " minutes.",
                    0, rules.capacity(), List.of());
        }

        if (requestedSeats < 1 || requestedSeats > rules.capacity()) {
            return ConflictResult.conflict(ConflictType.INVALID_CAPACITY,
                    "Requested seats must be between 1 and " + rules.capacity() + ".",
                    0, rules.capacity(), List.of());
        }

        // Check blocked maintenance / event slots first
        List<OccupiedInterval> blockConflicts = blockedIntervals.stream()
                .filter(b -> intervalsOverlap(newStart, newEnd, b.start(), b.end()))
                .toList();
        if (!blockConflicts.isEmpty()) {
            String reason = blockConflicts.get(0).reference() != null
                    ? blockConflicts.get(0).reference()
                    : "Scheduled maintenance or campus event.";
            return ConflictResult.conflict(ConflictType.MAINTENANCE_BLOCK,
                    "This slot is blocked: " + reason,
                    rules.capacity(), rules.capacity(), blockConflicts);
        }

        // Find overlapping active reservations / unexpired waiting-list offers
        List<OccupiedInterval> overlapping = activeBookingsAndOffers.stream()
                .filter(i -> intervalsOverlap(newStart, newEnd, i.start(), i.end()))
                .toList();

        if (rules.bookingMode() == BookingMode.EXCLUSIVE) {
            if (!overlapping.isEmpty()) {
                return ConflictResult.conflict(ConflictType.BOOKING_OVERLAP,
                        "This resource is already reserved during the requested time window.",
                        rules.capacity(), rules.capacity(), overlapping);
            }
            return ConflictResult.clear(0, rules.capacity());
        }

        // SHARED_CAPACITY: sweep-line exact peak concurrent seats in [newStart, newEnd)
        int peakUsed = computePeakConcurrentSeats(newStart, newEnd, overlapping);
        if (peakUsed + requestedSeats > rules.capacity()) {
            int remaining = Math.max(0, rules.capacity() - peakUsed);
            return ConflictResult.conflict(ConflictType.CAPACITY_EXCEEDED,
                    "Insufficient capacity for this time slot. Only " + remaining
                            + " of " + rules.capacity() + " seats remain available.",
                    peakUsed, rules.capacity(), overlapping);
        }

        return ConflictResult.clear(peakUsed, rules.capacity());
    }

    /**
     * Exact sweep-line computation of peak simultaneously occupied seats within [windowStart, windowEnd).
     * Processes departures (-delta) before arrivals (+delta) at identical timestamps so back-to-back
     * intervals never double-count capacity.
     * Complexity: O(N log N).
     */
    public int computePeakConcurrentSeats(LocalDateTime windowStart, LocalDateTime windowEnd,
                                          List<OccupiedInterval> intervals) {
        List<SweepEvent> events = new ArrayList<>(intervals.size() * 2);
        for (OccupiedInterval interval : intervals) {
            if (!intervalsOverlap(windowStart, windowEnd, interval.start(), interval.end())) {
                continue;
            }
            LocalDateTime clampedStart = interval.start().isBefore(windowStart) ? windowStart : interval.start();
            LocalDateTime clampedEnd = interval.end().isAfter(windowEnd) ? windowEnd : interval.end();
            events.add(new SweepEvent(clampedStart, interval.seats()));
            events.add(new SweepEvent(clampedEnd, -interval.seats()));
        }

        events.sort(Comparator.comparing(SweepEvent::time)
                .thenComparingInt(SweepEvent::delta)); // -seats processed before +seats at same instant

        int current = 0;
        int peak = 0;
        for (SweepEvent event : events) {
            current += event.delta();
            if (current > peak) {
                peak = current;
            }
        }
        return peak;
    }
}

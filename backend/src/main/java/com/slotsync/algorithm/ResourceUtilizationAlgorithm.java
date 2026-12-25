package com.slotsync.algorithm;

import com.slotsync.entity.BookingMode;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * Algorithm D: Resource Utilization & Peak Hour Analytics.
 *
 * Formula:
 *   Utilization (%) = (Booked Hours / Available Operating Hours) * 100
 *
 * Handles:
 *   - Division-by-zero safety (returns 0.0 when available operating hours <= 0).
 *   - Interval clamping to [windowStart, windowEnd].
 *   - Maintenance block subtraction from operating hours.
 *   - EXCLUSIVE interval merging vs SHARED_CAPACITY seat-hour weighting.
 *   - Hourly utilization histogram (0..23).
 */
@Component
public class ResourceUtilizationAlgorithm {

    public record TimeSlice(LocalDateTime start, LocalDateTime end, int seats) {}

    public record UtilizationSummary(
            double bookedHours,
            double availableOperatingHours,
            double blockedHours,
            double utilizationPercentage
    ) {}

    public record HourlyBucket(int hour, String label, int bookingCount, double bookedMinutes) {}

    public UtilizationSummary calculate(
            LocalDate startDate,
            LocalDate endDate,
            BookingMode bookingMode,
            int capacity,
            Map<DayOfWeek, ConflictDetectionAlgorithm.OperatingWindow> schedule,
            List<TimeSlice> countedBookings,
            List<TimeSlice> blockedSlots
    ) {
        if (startDate == null || endDate == null || endDate.isBefore(startDate)) {
            return new UtilizationSummary(0.0, 0.0, 0.0, 0.0);
        }

        double totalOperatingMinutes = 0.0;
        double totalBlockedMinutes = 0.0;

        for (LocalDate d = startDate; !d.isAfter(endDate); d = d.plusDays(1)) {
            ConflictDetectionAlgorithm.OperatingWindow win = schedule.get(d.getDayOfWeek());
            if (win == null || win.closed()) {
                continue;
            }
            LocalDateTime dayOpen = LocalDateTime.of(d, win.openTime());
            LocalDateTime dayClose = LocalDateTime.of(d, win.closeTime());
            if (!dayOpen.isBefore(dayClose)) {
                continue;
            }
            double dayMinutes = Duration.between(dayOpen, dayClose).toMinutes();
            totalOperatingMinutes += dayMinutes;

            List<TimeSlice> clampedBlocks = clampIntervals(blockedSlots, dayOpen, dayClose);
            totalBlockedMinutes += sumMergedMinutes(clampedBlocks);
        }

        double availableMinutes = Math.max(0.0, totalOperatingMinutes - totalBlockedMinutes);
        if (availableMinutes <= 0.0) {
            return new UtilizationSummary(0.0, 0.0, round2(totalBlockedMinutes / 60.0), 0.0);
        }

        LocalDateTime windowStart = startDate.atStartOfDay();
        LocalDateTime windowEnd = endDate.plusDays(1).atStartOfDay();
        List<TimeSlice> clampedBookings = clampIntervals(countedBookings, windowStart, windowEnd);

        double bookedHours;
        double effectiveAvailableHours;

        if (bookingMode == BookingMode.SHARED_CAPACITY && capacity > 1) {
            double seatMinutes = 0.0;
            for (TimeSlice slice : clampedBookings) {
                seatMinutes += Duration.between(slice.start(), slice.end()).toMinutes()
                        * Math.max(1, Math.min(slice.seats(), capacity));
            }
            bookedHours = seatMinutes / 60.0;
            effectiveAvailableHours = (availableMinutes / 60.0) * capacity;
        } else {
            double mergedMinutes = sumMergedMinutes(clampedBookings);
            bookedHours = mergedMinutes / 60.0;
            effectiveAvailableHours = availableMinutes / 60.0;
        }

        double pct = effectiveAvailableHours <= 0.0
                ? 0.0
                : Math.min(100.0, (bookedHours / effectiveAvailableHours) * 100.0);

        return new UtilizationSummary(
                round2(bookedHours),
                round2(effectiveAvailableHours),
                round2(totalBlockedMinutes / 60.0),
                round2(pct)
        );
    }

    public List<HourlyBucket> calculatePeakHours(List<TimeSlice> bookings) {
        int[] counts = new int[24];
        double[] minutes = new double[24];

        for (TimeSlice slice : bookings) {
            if (slice.start() == null || slice.end() == null || !slice.start().isBefore(slice.end())) {
                continue;
            }
            LocalDateTime cursor = slice.start();
            while (cursor.isBefore(slice.end())) {
                int hour = cursor.getHour();
                LocalDateTime nextHour = cursor.toLocalDate().atTime(LocalTime.of(hour, 0)).plusHours(1);
                LocalDateTime segmentEnd = slice.end().isBefore(nextHour) ? slice.end() : nextHour;
                double mins = Duration.between(cursor, segmentEnd).toMinutes();
                if (mins > 0) {
                    counts[hour] += 1;
                    minutes[hour] += mins;
                }
                cursor = segmentEnd;
            }
        }

        List<HourlyBucket> result = new ArrayList<>(24);
        for (int h = 0; h < 24; h++) {
            result.add(new HourlyBucket(h, String.format("%02d:00", h), counts[h], round2(minutes[h])));
        }
        return result;
    }

    private List<TimeSlice> clampIntervals(List<TimeSlice> slices, LocalDateTime windowStart, LocalDateTime windowEnd) {
        List<TimeSlice> out = new ArrayList<>();
        for (TimeSlice s : slices) {
            if (s.start() == null || s.end() == null) {
                continue;
            }
            if (s.start().isBefore(windowEnd) && s.end().isAfter(windowStart)) {
                LocalDateTime cs = s.start().isBefore(windowStart) ? windowStart : s.start();
                LocalDateTime ce = s.end().isAfter(windowEnd) ? windowEnd : s.end();
                if (cs.isBefore(ce)) {
                    out.add(new TimeSlice(cs, ce, s.seats()));
                }
            }
        }
        return out;
    }

    private double sumMergedMinutes(List<TimeSlice> slices) {
        if (slices.isEmpty()) {
            return 0.0;
        }
        List<TimeSlice> sorted = slices.stream()
                .sorted(Comparator.comparing(TimeSlice::start))
                .toList();

        LocalDateTime curStart = sorted.get(0).start();
        LocalDateTime curEnd = sorted.get(0).end();
        double total = 0.0;

        for (int i = 1; i < sorted.size(); i++) {
            TimeSlice next = sorted.get(i);
            if (!next.start().isAfter(curEnd)) {
                if (next.end().isAfter(curEnd)) {
                    curEnd = next.end();
                }
            } else {
                total += Duration.between(curStart, curEnd).toMinutes();
                curStart = next.start();
                curEnd = next.end();
            }
        }
        total += Duration.between(curStart, curEnd).toMinutes();
        return total;
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}

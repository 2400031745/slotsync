package com.slotsync.algorithm;

import com.slotsync.algorithm.ConflictDetectionAlgorithm.ConflictResult;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OccupiedInterval;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OperatingWindow;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ResourceRules;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * Algorithm C: Alternative Slot Recommendation.
 *
 * When a requested slot is unavailable, scans valid operating intervals of the
 * same duration across the target day and up to +7 days ahead, ranks feasible
 * slots by temporal proximity to the original request, and returns the top 3.
 */
@Component
@RequiredArgsConstructor
public class AlternativeSlotRecommendationAlgorithm {

    private static final int DEFAULT_MAX_RECOMMENDATIONS = 3;
    private static final int MAX_SEARCH_DAYS = 7;
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    private final ConflictDetectionAlgorithm conflictDetectionAlgorithm;

    public record AlternativeSlot(
            LocalDate date,
            LocalTime startTime,
            LocalTime endTime,
            LocalDateTime startDateTime,
            LocalDateTime endDateTime,
            int availableCapacity,
            long proximityMinutes,
            String reason
    ) {}

    public List<AlternativeSlot> recommend(
            LocalDateTime requestedStart,
            LocalDateTime requestedEnd,
            int requestedSeats,
            ResourceRules rules,
            Map<DayOfWeek, OperatingWindow> weeklySchedule,
            List<OccupiedInterval> activeBookingsAndOffers,
            List<OccupiedInterval> blockedIntervals,
            LocalDateTime now
    ) {
        return recommend(requestedStart, requestedEnd, requestedSeats, rules, weeklySchedule,
                activeBookingsAndOffers, blockedIntervals, now, DEFAULT_MAX_RECOMMENDATIONS);
    }

    public List<AlternativeSlot> recommend(
            LocalDateTime requestedStart,
            LocalDateTime requestedEnd,
            int requestedSeats,
            ResourceRules rules,
            Map<DayOfWeek, OperatingWindow> weeklySchedule,
            List<OccupiedInterval> activeBookingsAndOffers,
            List<OccupiedInterval> blockedIntervals,
            LocalDateTime now,
            int limit
    ) {
        if (requestedStart == null || requestedEnd == null || rules == null || weeklySchedule == null || now == null) {
            return List.of();
        }
        long durationMinutes = Duration.between(requestedStart, requestedEnd).toMinutes();
        if (durationMinutes <= 0 || rules.slotIncrementMinutes() <= 0) {
            return List.of();
        }
        int step = Math.max(15, rules.slotIncrementMinutes());
        LocalDate baseDate = requestedStart.toLocalDate();
        LocalTime requestedTime = requestedStart.toLocalTime();
        LocalDate maxAllowedDate = now.toLocalDate().plusDays(Math.max(0, rules.maxAdvanceDays()));

        List<AlternativeSlot> candidates = new ArrayList<>();

        for (int dayOffset = 0; dayOffset <= MAX_SEARCH_DAYS; dayOffset++) {
            LocalDate candidateDate = baseDate.plusDays(dayOffset);
            if (candidateDate.isBefore(now.toLocalDate()) || candidateDate.isAfter(maxAllowedDate)) {
                continue;
            }
            OperatingWindow window = weeklySchedule.get(candidateDate.getDayOfWeek());
            if (window == null || window.closed() || window.openTime() == null || window.closeTime() == null) {
                continue;
            }

            LocalTime cursor = window.openTime();
            while (!cursor.plusMinutes(durationMinutes).isAfter(window.closeTime())) {
                LocalDateTime candStart = LocalDateTime.of(candidateDate, cursor);
                LocalDateTime candEnd = candStart.plusMinutes(durationMinutes);

                // Skip the exact requested interval and non-future slots
                if (!candStart.equals(requestedStart) && candStart.isAfter(now)) {
                    ConflictResult check = conflictDetectionAlgorithm.evaluate(
                            candStart, candEnd, requestedSeats, rules, window,
                            activeBookingsAndOffers, blockedIntervals, now
                    );
                    if (!check.hasConflict()) {
                        long timeDiffMinutes = Math.abs(Duration.between(requestedTime, cursor).toMinutes());
                        long proximity = timeDiffMinutes + (long) dayOffset * 1440L;
                        candidates.add(new AlternativeSlot(
                                candidateDate,
                                cursor,
                                candEnd.toLocalTime(),
                                candStart,
                                candEnd,
                                check.availableCapacity(),
                                proximity,
                                buildReason(dayOffset, requestedTime, cursor)
                        ));
                    }
                }
                LocalTime next = cursor.plusMinutes(step);
                if (!next.isAfter(cursor)) {
                    break; // guard against midnight wrap
                }
                cursor = next;
            }

            // Once we have enough strong candidates from earlier days, avoid scanning unnecessarily far
            if (dayOffset >= 1 && candidates.size() >= limit * 3) {
                break;
            }
        }

        return candidates.stream()
                .sorted(Comparator.comparingLong(AlternativeSlot::proximityMinutes)
                        .thenComparing(AlternativeSlot::startDateTime))
                .limit(Math.max(1, limit))
                .toList();
    }

    private String buildReason(int dayOffset, LocalTime requestedTime, LocalTime candidateTime) {
        if (dayOffset == 0) {
            long diff = Duration.between(requestedTime, candidateTime).toMinutes();
            String direction = diff > 0 ? "later" : "earlier";
            long abs = Math.abs(diff);
            if (abs < 60) {
                return abs + " min " + direction + " today";
            }
            long hrs = abs / 60;
            long rem = abs % 60;
            return rem == 0
                    ? hrs + (hrs == 1 ? " hr " : " hrs ") + direction + " same day"
                    : hrs + "h " + rem + "m " + direction + " same day";
        }
        if (dayOffset == 1) {
            return candidateTime.equals(requestedTime)
                    ? "Tomorrow, same time (" + candidateTime.format(TIME_FMT) + ")"
                    : "Tomorrow at " + candidateTime.format(TIME_FMT);
        }
        return "In " + dayOffset + " days at " + candidateTime.format(TIME_FMT);
    }
}

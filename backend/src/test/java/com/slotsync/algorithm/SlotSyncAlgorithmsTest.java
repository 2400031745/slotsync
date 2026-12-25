package com.slotsync.algorithm;

import com.slotsync.algorithm.AlternativeSlotRecommendationAlgorithm.AlternativeSlot;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.*;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.HourlyBucket;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.TimeSlice;
import com.slotsync.algorithm.ResourceUtilizationAlgorithm.UtilizationSummary;
import com.slotsync.algorithm.WaitingListPriorityAlgorithm.ScoreBreakdown;
import com.slotsync.algorithm.WaitingListPriorityAlgorithm.WaitingCandidate;
import com.slotsync.entity.BookingMode;
import com.slotsync.entity.ResourceStatus;
import com.slotsync.entity.Role;
import com.slotsync.entity.UrgencyLevel;
import org.junit.jupiter.api.Test;

import java.time.*;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SlotSyncAlgorithmsTest {

    private final ConflictDetectionAlgorithm conflictAlgo = new ConflictDetectionAlgorithm();
    private final WaitingListPriorityAlgorithm priorityAlgo = new WaitingListPriorityAlgorithm();
    private final AlternativeSlotRecommendationAlgorithm altAlgo = new AlternativeSlotRecommendationAlgorithm(conflictAlgo);
    private final ResourceUtilizationAlgorithm utilAlgo = new ResourceUtilizationAlgorithm();

    @Test
    void conflictDetection_allowsAdjacentSlotsAndBlocksOverlap() {
        LocalDate d = LocalDate.now().plusDays(1);
        LocalDateTime now = LocalDateTime.now();
        ResourceRules rules = new ResourceRules(ResourceStatus.ACTIVE, BookingMode.EXCLUSIVE, 10, 30, 240, 30, 30);
        OperatingWindow window = new OperatingWindow(false, LocalTime.of(8, 0), LocalTime.of(22, 0));

        OccupiedInterval existing = new OccupiedInterval(
                LocalDateTime.of(d, LocalTime.of(10, 0)),
                LocalDateTime.of(d, LocalTime.of(12, 0)),
                10, "BOOKING", "SYN-001");

        // Adjacent slot [12:00, 14:00) must NOT conflict
        ConflictResult adjacent = conflictAlgo.evaluate(
                LocalDateTime.of(d, LocalTime.of(12, 0)),
                LocalDateTime.of(d, LocalTime.of(14, 0)),
                10, rules, window, List.of(existing), List.of(), now);
        assertFalse(adjacent.hasConflict());

        // Overlapping slot [11:00, 13:00) MUST conflict
        ConflictResult overlap = conflictAlgo.evaluate(
                LocalDateTime.of(d, LocalTime.of(11, 0)),
                LocalDateTime.of(d, LocalTime.of(13, 0)),
                10, rules, window, List.of(existing), List.of(), now);
        assertTrue(overlap.hasConflict());
        assertEquals(ConflictType.BOOKING_OVERLAP, overlap.conflictType());
    }

    @Test
    void conflictDetection_sharedCapacityUsesExactSweepLinePeak() {
        LocalDate d = LocalDate.now().plusDays(1);
        LocalDateTime now = LocalDateTime.now();
        ResourceRules rules = new ResourceRules(ResourceStatus.ACTIVE, BookingMode.SHARED_CAPACITY, 4, 30, 240, 30, 30);
        OperatingWindow window = new OperatingWindow(false, LocalTime.of(8, 0), LocalTime.of(22, 0));

        // 10:00-11:00 uses 2 seats, 11:00-12:00 uses 2 seats (sequential, NOT simultaneous 4!)
        OccupiedInterval b1 = new OccupiedInterval(
                LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)), 2, "BOOKING", "A");
        OccupiedInterval b2 = new OccupiedInterval(
                LocalDateTime.of(d, LocalTime.of(11, 0)), LocalDateTime.of(d, LocalTime.of(12, 0)), 2, "BOOKING", "B");

        // Requesting 2 seats for 10:00-12:00 fits cleanly (peak=2, 2+2<=4)
        ConflictResult ok = conflictAlgo.evaluate(
                LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(12, 0)),
                2, rules, window, List.of(b1, b2), List.of(), now);
        assertFalse(ok.hasConflict());
        assertEquals(2, ok.peakUsedCapacity());

        // Requesting 3 seats exceeds peak remaining (2+3=5>4)
        ConflictResult full = conflictAlgo.evaluate(
                LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(12, 0)),
                3, rules, window, List.of(b1, b2), List.of(), now);
        assertTrue(full.hasConflict());
        assertEquals(ConflictType.CAPACITY_EXCEEDED, full.conflictType());
    }

    @Test
    void waitingListPriority_capsStudentUrgencyAndRanksDeterministically() {
        assertEquals(UrgencyLevel.HIGH, priorityAlgo.sanitizeUrgencyForRole(UrgencyLevel.CRITICAL, Role.STUDENT));
        assertEquals(UrgencyLevel.CRITICAL, priorityAlgo.sanitizeUrgencyForRole(UrgencyLevel.CRITICAL, Role.FACULTY));

        Instant now = Instant.now();
        WaitingCandidate oldLow = new WaitingCandidate(1L, now.minusSeconds(3600 * 50), UrgencyLevel.LOW, 0, 0);
        WaitingCandidate newHigh = new WaitingCandidate(2L, now.minusSeconds(3600 * 2), UrgencyLevel.HIGH, 2, 1);

        ScoreBreakdown s1 = priorityAlgo.score(oldLow, now);
        ScoreBreakdown s2 = priorityAlgo.score(newHigh, now);
        assertTrue(s1.totalScore() > 0 && s1.totalScore() <= 100);
        assertTrue(s2.totalScore() > 0 && s2.totalScore() <= 100);

        // Deterministic tie-breaking: identical attributes -> earlier timestamp, then earlier ID
        Instant sameTime = now.minusSeconds(600);
        WaitingCandidate tieB = new WaitingCandidate(10L, sameTime, UrgencyLevel.NORMAL, 0, 0);
        WaitingCandidate tieA = new WaitingCandidate(5L, sameTime, UrgencyLevel.NORMAL, 0, 0);
        List<WaitingCandidate> ranked = priorityAlgo.rank(List.of(tieB, tieA), now);
        assertEquals(5L, ranked.get(0).id());
        assertEquals(10L, ranked.get(1).id());
    }

    @Test
    void alternativeSlotRecommendation_returnsTop3ClosestFreeIntervals() {
        LocalDate d = LocalDate.now().plusDays(1);
        LocalDateTime now = LocalDateTime.now();
        ResourceRules rules = new ResourceRules(ResourceStatus.ACTIVE, BookingMode.EXCLUSIVE, 10, 60, 240, 30, 30);
        Map<DayOfWeek, OperatingWindow> week = new EnumMap<>(DayOfWeek.class);
        for (DayOfWeek day : DayOfWeek.values()) {
            week.put(day, new OperatingWindow(false, LocalTime.of(8, 0), LocalTime.of(20, 0)));
        }

        OccupiedInterval booked = new OccupiedInterval(
                LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)),
                10, "BOOKING", "SYN-1");

        List<AlternativeSlot> alts = altAlgo.recommend(
                LocalDateTime.of(d, LocalTime.of(10, 0)),
                LocalDateTime.of(d, LocalTime.of(11, 0)),
                10, rules, week, List.of(booked), List.of(), now);

        assertEquals(3, alts.size());
        // Adjacent 09:00-10:00 and 11:00-12:00 have 60 min distance; next closest 08:30 or 11:30
        assertTrue(alts.get(0).proximityMinutes() <= alts.get(1).proximityMinutes());
        assertTrue(alts.get(1).proximityMinutes() <= alts.get(2).proximityMinutes());
        assertTrue(alts.stream().noneMatch(a ->
                ConflictDetectionAlgorithm.intervalsOverlap(a.startDateTime(), a.endDateTime(), booked.start(), booked.end())));
    }

    @Test
    void resourceUtilization_handlesZeroHoursAndMaintenanceDeduction() {
        LocalDate d = LocalDate.of(2026, 12, 28);
        Map<DayOfWeek, OperatingWindow> closed = new EnumMap<>(DayOfWeek.class);
        for (DayOfWeek day : DayOfWeek.values()) {
            closed.put(day, new OperatingWindow(true, LocalTime.of(8, 0), LocalTime.of(18, 0)));
        }
        UtilizationSummary zero = utilAlgo.calculate(d, d, BookingMode.EXCLUSIVE, 10, closed, List.of(), List.of());
        assertEquals(0.0, zero.utilizationPercentage());
        assertEquals(0.0, zero.availableOperatingHours());

        Map<DayOfWeek, OperatingWindow> open = new EnumMap<>(DayOfWeek.class);
        for (DayOfWeek day : DayOfWeek.values()) {
            open.put(day, new OperatingWindow(false, LocalTime.of(8, 0), LocalTime.of(18, 0))); // 10 hours
        }
        // 2 hours blocked -> 8 available hours. 2 hours booked -> 25%
        TimeSlice block = new TimeSlice(LocalDateTime.of(d, LocalTime.of(12, 0)), LocalDateTime.of(d, LocalTime.of(14, 0)), 10);
        TimeSlice booking = new TimeSlice(LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)), 10);
        UtilizationSummary summary = utilAlgo.calculate(d, d, BookingMode.EXCLUSIVE, 10, open, List.of(booking), List.of(block));
        assertEquals(8.0, summary.availableOperatingHours());
        assertEquals(2.0, summary.bookedHours());
        assertEquals(25.0, summary.utilizationPercentage());

        List<HourlyBucket> buckets = utilAlgo.calculatePeakHours(List.of(booking));
        assertEquals(1, buckets.get(9).bookingCount());
        assertEquals(60.0, buckets.get(9).bookedMinutes());
        assertEquals(1, buckets.get(10).bookingCount());
        assertEquals(0, buckets.get(11).bookingCount());
    }
}

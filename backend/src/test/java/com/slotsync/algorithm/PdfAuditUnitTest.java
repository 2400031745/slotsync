package com.slotsync.algorithm;

import com.slotsync.algorithm.ConflictDetectionAlgorithm.ConflictResult;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ConflictType;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OccupiedInterval;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.OperatingWindow;
import com.slotsync.algorithm.ConflictDetectionAlgorithm.ResourceRules;
import com.slotsync.entity.BookingMode;
import com.slotsync.entity.ResourceStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PdfAuditUnitTest {

    private final ConflictDetectionAlgorithm algo = new ConflictDetectionAlgorithm();

    private static final OperatingWindow DAY = new OperatingWindow(false, LocalTime.of(8, 0), LocalTime.of(22, 0));
    private static final ResourceRules EXCLUSIVE = new ResourceRules(
            ResourceStatus.ACTIVE, BookingMode.EXCLUSIVE, 10, 30, 240, 30, 30);
    private static final ResourceRules SHARED_6 = new ResourceRules(
            ResourceStatus.ACTIVE, BookingMode.SHARED_CAPACITY, 6, 30, 240, 30, 30);

    @Test
    void handlesNullAndMalformedRulesWithoutThrowing() {
        LocalDate d = LocalDate.of(2027, 1, 10);
        LocalDateTime now = LocalDateTime.of(2027, 1, 1, 9, 0);
        LocalDateTime s = LocalDateTime.of(d, LocalTime.of(10, 0));
        LocalDateTime e = LocalDateTime.of(d, LocalTime.of(11, 0));

        assertTrue(algo.evaluate(s, e, 1, null, DAY, List.of(), List.of(), now).hasConflict());
        assertTrue(algo.evaluate(s, e, 1, EXCLUSIVE, null, List.of(), List.of(), now).hasConflict());
        assertTrue(algo.evaluate(s, e, 1, EXCLUSIVE, new OperatingWindow(false, null, LocalTime.of(18, 0)),
                List.of(), List.of(), now).hasConflict());
        assertTrue(algo.evaluate(s, e, 1, EXCLUSIVE, DAY, List.of(), List.of(), null).hasConflict());

        ResourceRules zeroCap = new ResourceRules(ResourceStatus.ACTIVE, BookingMode.EXCLUSIVE, 0, 30, 120, 30, 14);
        assertEquals(ConflictType.INVALID_CAPACITY, algo.evaluate(s, e, 1, zeroCap, DAY, null, null, now).conflictType());

        ResourceRules badDur = new ResourceRules(ResourceStatus.ACTIVE, BookingMode.EXCLUSIVE, 5, 120, 60, 30, 14);
        assertEquals(ConflictType.INVALID_DURATION, algo.evaluate(s, e, 1, badDur, DAY, null, null, now).conflictType());

        // Null lists must not NPE
        assertFalse(algo.evaluate(s, e, 1, EXCLUSIVE, DAY, null, null, now).hasConflict());
    }

    @Test
    void rejectsSubMinuteSecondsAndUnalignedStartTimes() {
        LocalDate d = LocalDate.of(2027, 1, 10);
        LocalDateTime now = LocalDateTime.of(2027, 1, 1, 9, 0);

        // 29m30s would truncate to 29m, 30m30s would truncate to 30m and slip past 30m min!
        ConflictResult secBypass = algo.evaluate(
                LocalDateTime.of(d, LocalTime.of(10, 0, 0)),
                LocalDateTime.of(d, LocalTime.of(10, 30, 30)),
                1, EXCLUSIVE, DAY, List.of(), List.of(), now);
        assertEquals(ConflictType.INVALID_TIME_RANGE, secBypass.conflictType());

        // 10:07-11:07 has valid 60m duration but misaligned start against 08:00 / 30m grid
        ConflictResult unaligned = algo.evaluate(
                LocalDateTime.of(d, LocalTime.of(10, 7)),
                LocalDateTime.of(d, LocalTime.of(11, 7)),
                1, EXCLUSIVE, DAY, List.of(), List.of(), now);
        assertEquals(ConflictType.INVALID_DURATION, unaligned.conflictType());
    }

    @Test
    void enforcesStrictFutureBoundaryRelativeToClock() {
        LocalDate d = LocalDate.of(2027, 1, 10);
        LocalDateTime slotStart = LocalDateTime.of(d, LocalTime.of(10, 0));
        LocalDateTime slotEnd = LocalDateTime.of(d, LocalTime.of(11, 0));

        // start == now -> rejected!
        assertEquals(ConflictType.PAST_SLOT,
                algo.evaluate(slotStart, slotEnd, 1, EXCLUSIVE, DAY, List.of(), List.of(), slotStart).conflictType());
        // start == now - 1s -> rejected!
        assertEquals(ConflictType.PAST_SLOT,
                algo.evaluate(slotStart, slotEnd, 1, EXCLUSIVE, DAY, List.of(), List.of(), slotStart.plusSeconds(1)).conflictType());
        // start == now + 1s -> accepted!
        assertFalse(algo.evaluate(slotStart, slotEnd, 1, EXCLUSIVE, DAY, List.of(), List.of(), slotStart.minusSeconds(1)).hasConflict());
    }

    @Test
    void sweepLineHandlesMixedNestedAdjacentOverflowAndZeroSeats() {
        LocalDate d = LocalDate.of(2027, 1, 10);
        LocalDateTime now = LocalDateTime.of(2027, 1, 1, 9, 0);

        List<OccupiedInterval> mixed = List.of(
                new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(10, 30)), 3, "BOOKING", "A"),
                new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)), 2, "BOOKING", "B"),
                new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(10, 15)), LocalDateTime.of(d, LocalTime.of(10, 45)), 0, "BOOKING", "ZERO"),
                new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(10, 15)), LocalDateTime.of(d, LocalTime.of(10, 45)), -2, "BOOKING", "NEG")
        );

        // Peak during [10:00, 10:30) is 3+2=5 -> requesting 2 seats exceeds capacity 6
        ConflictResult over = algo.evaluate(
                LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)),
                2, SHARED_6, DAY, mixed, List.of(), now);
        assertEquals(ConflictType.CAPACITY_EXCEEDED, over.conflictType());
        assertEquals(5, over.peakUsedCapacity());
        assertEquals(1, over.availableCapacity());

        // Requesting 1 seat in [10:00, 11:00) fits cleanly (5+1 == 6)
        assertFalse(algo.evaluate(
                LocalDateTime.of(d, LocalTime.of(10, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)),
                1, SHARED_6, DAY, mixed, List.of(), now).hasConflict());

        // Adjacent departure/arrival at 10:30 doesn't double-count
        long peakAdjacent = algo.computePeakConcurrentSeatsLong(
                LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(12, 0)),
                List.of(
                        new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(10, 30)), 6, "BOOKING", "A"),
                        new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(10, 30)), LocalDateTime.of(d, LocalTime.of(12, 0)), 6, "BOOKING", "B")
                ));
        assertEquals(6L, peakAdjacent);

        // Overflow safety: two MAX_VALUE intervals must not wrap negative!
        long peakHuge = algo.computePeakConcurrentSeatsLong(
                LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)),
                List.of(
                        new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)), Integer.MAX_VALUE, "BOOKING", "BIG1"),
                        new OccupiedInterval(LocalDateTime.of(d, LocalTime.of(9, 0)), LocalDateTime.of(d, LocalTime.of(11, 0)), Integer.MAX_VALUE, "BOOKING", "BIG2")
                ));
        assertEquals((long) Integer.MAX_VALUE * 2L, peakHuge);
    }

    @Test
    void handlesLeapDayYearRolloverOpenCloseExactAndCrossDay() {
        // Leap day 2028-02-29
        LocalDate leap = LocalDate.of(2028, 2, 29);
        assertFalse(algo.evaluate(
                LocalDateTime.of(leap, LocalTime.of(8, 0)),
                LocalDateTime.of(leap, LocalTime.of(10, 0)),
                1, EXCLUSIVE, DAY, List.of(), List.of(),
                LocalDateTime.of(2028, 2, 28, 12, 0)).hasConflict());

        // Year rollover exact close time 22:00
        LocalDate nye = LocalDate.of(2026, 12, 31);
        assertFalse(algo.evaluate(
                LocalDateTime.of(nye, LocalTime.of(20, 0)),
                LocalDateTime.of(nye, LocalTime.of(22, 0)),
                1, EXCLUSIVE, DAY, List.of(), List.of(),
                LocalDateTime.of(2026, 12, 30, 10, 0)).hasConflict());

        // Cross-day rejected
        assertEquals(ConflictType.INVALID_TIME_RANGE, algo.evaluate(
                LocalDateTime.of(nye, LocalTime.of(23, 0)),
                LocalDateTime.of(LocalDate.of(2027, 1, 1), LocalTime.of(1, 0)),
                1, EXCLUSIVE, DAY, List.of(), List.of(),
                LocalDateTime.of(2026, 12, 30, 10, 0)).conflictType());

        // Closed day rejected
        assertEquals(ConflictType.OUTSIDE_OPERATING_HOURS, algo.evaluate(
                LocalDateTime.of(nye, LocalTime.of(10, 0)),
                LocalDateTime.of(nye, LocalTime.of(11, 0)),
                1, EXCLUSIVE, new OperatingWindow(true, LocalTime.of(8, 0), LocalTime.of(22, 0)),
                List.of(), List.of(), LocalDateTime.of(2026, 12, 30, 10, 0)).conflictType());
    }
}

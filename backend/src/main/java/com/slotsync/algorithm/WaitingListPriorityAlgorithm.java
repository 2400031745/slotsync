package com.slotsync.algorithm;

import com.slotsync.entity.Role;
import com.slotsync.entity.UrgencyLevel;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

/**
 * Algorithm B: Priority-Based Waiting List Ranking Engine.
 *
 * Weighted Scoring Model (each factor normalized to [0, 100]):
 *   - Waiting Duration:              40%  (saturates at 72 hours = 4320 minutes)
 *   - Request Urgency:               30%  (LOW=25, NORMAL=50, HIGH=80, CRITICAL=100)
 *   - Previous Failed Attempts:      20%  (min(100, attempts * 25))
 *   - Fairness Adjustment:           10%  (max(0, 100 - recentBookings30Days * 15))
 *
 * Anti-manipulation rule:
 *   STUDENT accounts are capped at HIGH urgency on self-submitted requests so
 *   CRITICAL priority cannot be abused to bypass queues.
 *
 * Deterministic Tie-Breaking:
 *   1. Higher total priority score (4 decimal places)
 *   2. Earlier waiting timestamp (createdAt)
 *   3. Earlier request ID (id)
 */
@Component
public class WaitingListPriorityAlgorithm {

    public static final double WEIGHT_WAIT_DURATION = 0.40;
    public static final double WEIGHT_URGENCY = 0.30;
    public static final double WEIGHT_FAILED_ATTEMPTS = 0.20;
    public static final double WEIGHT_FAIRNESS = 0.10;

    private static final double MAX_WAIT_MINUTES = 72.0 * 60.0; // 4320 minutes
    private static final double FAILED_ATTEMPT_STEP = 25.0;
    private static final double FAIRNESS_PENALTY_PER_BOOKING = 15.0;

    public record WaitingCandidate(
            Long id,
            Instant createdAt,
            UrgencyLevel urgencyLevel,
            int previousFailedAttempts,
            long recentBookingsLast30Days
    ) {}

    public record ScoreBreakdown(
            Long candidateId,
            double waitDurationScore,
            double urgencyScore,
            double failedAttemptsScore,
            double fairnessScore,
            double totalScore
    ) {}

    public UrgencyLevel sanitizeUrgencyForRole(UrgencyLevel requested, Role role) {
        UrgencyLevel level = requested != null ? requested : UrgencyLevel.NORMAL;
        if (role == Role.STUDENT && level == UrgencyLevel.CRITICAL) {
            return UrgencyLevel.HIGH;
        }
        return level;
    }

    public double computeFairnessScore(long recentBookingsLast30Days) {
        double raw = 100.0 - (Math.max(0L, recentBookingsLast30Days) * FAIRNESS_PENALTY_PER_BOOKING);
        return clamp0To100(raw);
    }

    public ScoreBreakdown score(WaitingCandidate candidate, Instant now) {
        long waitedMinutes = Math.max(0L, Duration.between(candidate.createdAt(), now).toMinutes());
        double waitScore = clamp0To100((waitedMinutes / MAX_WAIT_MINUTES) * 100.0);

        UrgencyLevel urgency = candidate.urgencyLevel() != null ? candidate.urgencyLevel() : UrgencyLevel.NORMAL;
        double urgencyScore = clamp0To100(urgency.getNormalizedScore());

        double attemptsScore = clamp0To100(Math.max(0, candidate.previousFailedAttempts()) * FAILED_ATTEMPT_STEP);
        double fairnessScore = computeFairnessScore(candidate.recentBookingsLast30Days());

        double total = WEIGHT_WAIT_DURATION * waitScore
                + WEIGHT_URGENCY * urgencyScore
                + WEIGHT_FAILED_ATTEMPTS * attemptsScore
                + WEIGHT_FAIRNESS * fairnessScore;

        double roundedTotal = Math.round(total * 10000.0) / 10000.0;
        return new ScoreBreakdown(
                candidate.id(),
                round2(waitScore),
                round2(urgencyScore),
                round2(attemptsScore),
                round2(fairnessScore),
                roundedTotal
        );
    }

    public List<WaitingCandidate> rank(List<WaitingCandidate> candidates, Instant now) {
        return candidates.stream()
                .sorted(Comparator
                        .<WaitingCandidate>comparingDouble(c -> score(c, now).totalScore()).reversed()
                        .thenComparing(WaitingCandidate::createdAt)
                        .thenComparingLong(WaitingCandidate::id))
                .toList();
    }

    private double clamp0To100(double value) {
        return Math.max(0.0, Math.min(100.0, value));
    }

    private double round2(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}

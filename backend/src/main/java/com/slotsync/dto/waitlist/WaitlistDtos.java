package com.slotsync.dto.waitlist;

import com.slotsync.entity.UrgencyLevel;
import com.slotsync.entity.WaitingListStatus;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public final class WaitlistDtos {
    private WaitlistDtos() {}

    public record JoinWaitlistRequest(
            @NotNull Long resourceId,
            @NotNull LocalDate requestedDate,
            @NotNull LocalTime requestedStartTime,
            @NotNull LocalTime requestedEndTime,
            @Min(1) @Max(5000) Integer seatsRequested,
            @NotBlank @Size(min = 3, max = 500) String purpose,
            UrgencyLevel urgencyLevel
    ) {}

    public record WaitingListDto(
            Long id,
            Long resourceId,
            String resourceName,
            String resourceCode,
            String building,
            String resourceImageUrl,
            Long userId,
            String userFullName,
            String userEmail,
            String userRole,
            LocalDate requestedDate,
            LocalTime requestedStartTime,
            LocalTime requestedEndTime,
            LocalDateTime startDateTime,
            LocalDateTime endDateTime,
            int seatsRequested,
            String purpose,
            UrgencyLevel urgencyLevel,
            int previousFailedAttempts,
            double fairnessAdjustmentScore,
            double priorityScore,
            WaitingListStatus status,
            Instant offerExpiresAt,
            Long acceptedBookingId,
            String acceptedBookingReference,
            Integer queuePosition,
            Instant createdAt,
            Double waitDurationScore,
            Double urgencyScore,
            Double failedAttemptsScore,
            Double fairnessScore
    ) {}
}

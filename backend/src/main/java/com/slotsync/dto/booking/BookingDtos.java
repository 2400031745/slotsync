package com.slotsync.dto.booking;

import com.slotsync.algorithm.AlternativeSlotRecommendationAlgorithm.AlternativeSlot;
import com.slotsync.entity.BookingStatus;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

public final class BookingDtos {
    private BookingDtos() {}

    public record CreateBookingRequest(
            @NotNull(message = "Resource ID is required.")
            Long resourceId,

            @NotNull(message = "Booking date is required.")
            LocalDate bookingDate,

            @NotNull(message = "Start time is required.")
            LocalTime startTime,

            @NotNull(message = "End time is required.")
            LocalTime endTime,

            @NotBlank(message = "Purpose is required.")
            @Size(min = 3, max = 500, message = "Purpose must be between 3 and 500 characters.")
            String purpose,

            @Min(1) @Max(5000)
            Integer attendeeCount,

            @Min(1) @Max(5000)
            Integer seatsRequested
    ) {}

    public record CancelBookingRequest(
            @Size(max = 500) String reason
    ) {}

    public record RejectBookingRequest(
            @NotBlank(message = "Rejection reason is required.")
            @Size(max = 500) String reason
    ) {}

    public record CheckInRequest(
            @NotBlank(message = "QR token is required.") String qrToken
    ) {}

    public record BookingDto(
            Long id,
            String bookingReference,
            Long resourceId,
            String resourceName,
            String resourceCode,
            String categoryName,
            String building,
            String roomNumber,
            String resourceImageUrl,
            Long userId,
            String userFullName,
            String userEmail,
            String userUniversityId,
            String userRole,
            LocalDate bookingDate,
            LocalTime startTime,
            LocalTime endTime,
            LocalDateTime startDateTime,
            LocalDateTime endDateTime,
            String purpose,
            int attendeeCount,
            int seatsReserved,
            BookingStatus status,
            String qrToken,
            Instant checkedInAt,
            String cancellationReason,
            Instant cancelledAt,
            Instant approvedAt,
            Instant createdAt,
            String recurrenceGroupId
    ) {}

    public record ConflictPayload(
            String conflictType,
            String explanation,
            int peakUsedCapacity,
            int availableCapacity,
            boolean waitlistEligible,
            List<AlternativeSlot> alternatives
    ) {}

    public record RecurringBookingRequest(
            @NotNull(message = "Resource ID is required.")
            Long resourceId,

            @NotNull(message = "Start date is required.")
            LocalDate startDate,

            @NotNull(message = "End date is required.")
            LocalDate endDate,

            @NotNull(message = "Start time is required.")
            LocalTime startTime,

            @NotNull(message = "End time is required.")
            LocalTime endTime,

            @NotBlank(message = "Purpose is required.")
            @Size(min = 3, max = 500, message = "Purpose must be between 3 and 500 characters.")
            String purpose,

            @Min(1) @Max(5000)
            Integer attendeeCount,

            @Min(1) @Max(5000)
            Integer seatsRequested
    ) {}

    public record RecurringOccurrencePreview(
            LocalDate date,
            boolean available,
            String conflictType,
            String message
    ) {}

    public record RecurringPreviewResponse(
            int totalOccurrences,
            boolean allAvailable,
            List<RecurringOccurrencePreview> occurrences
    ) {}

    public record ScannerRequest(
            @NotBlank(message = "QR token or booking reference is required.")
            @Size(max = 500)
            String code
    ) {}

    public record ScannerResultDto(
            String outcome, // VALID, CHECKED_IN, TOO_EARLY, EXPIRED, ALREADY_CHECKED_IN, CANCELLED, PENDING_APPROVAL, NOT_FOUND
            String message,
            String bookingReference,
            String resourceName,
            String resourceCode,
            String building,
            LocalDate bookingDate,
            LocalTime startTime,
            LocalTime endTime,
            int seatsReserved,
            String attendeeName,
            BookingStatus status,
            Instant checkedInAt
    ) {}
}

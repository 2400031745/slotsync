package com.slotsync.dto.resource;

import com.slotsync.entity.BlockType;
import com.slotsync.entity.BookingMode;
import com.slotsync.entity.ResourceStatus;
import jakarta.validation.constraints.*;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

public final class ResourceDtos {
    private ResourceDtos() {}

    public record DepartmentDto(Long id, String code, String name, String building, String description) {}

    public record CategoryDto(Long id, String name, String slug, String description,
                              String icon, String colorHex, boolean requiresApprovalDefault) {}

    public record ScheduleDto(Long id, DayOfWeek dayOfWeek, LocalTime openTime,
                              LocalTime closeTime, boolean closed) {}

    public record BlockedSlotDto(Long id, Long resourceId, LocalDateTime startDateTime,
                                 LocalDateTime endDateTime, String reason, BlockType blockType,
                                 String createdByName) {}

    public record ResourceDto(
            Long id,
            String name,
            String code,
            Long categoryId,
            String categoryName,
            String categorySlug,
            String categoryColor,
            Long departmentId,
            String departmentCode,
            String departmentName,
            String building,
            String floor,
            String roomNumber,
            int capacity,
            BookingMode bookingMode,
            String description,
            List<String> facilities,
            String bookingRules,
            String imageUrl,
            List<String> galleryUrls,
            int minBookingMinutes,
            int maxBookingMinutes,
            int slotIncrementMinutes,
            boolean requiresApproval,
            int maxAdvanceDays,
            ResourceStatus status
    ) {}

    public record ResourceDetailDto(
            ResourceDto resource,
            List<ScheduleDto> schedules,
            List<BlockedSlotDto> upcomingBlockedSlots,
            double todayUtilizationPercent
    ) {}

    public record AvailabilitySlotDto(
            LocalTime startTime,
            LocalTime endTime,
            LocalDateTime startDateTime,
            LocalDateTime endDateTime,
            boolean available,
            int usedCapacity,
            int availableCapacity,
            String status, // AVAILABLE, PARTIAL, FULL, BLOCKED, PAST
            String label
    ) {}

    public record AvailabilityResponseDto(
            Long resourceId,
            String resourceName,
            LocalDate date,
            BookingMode bookingMode,
            int totalCapacity,
            boolean closed,
            LocalTime openTime,
            LocalTime closeTime,
            List<AvailabilitySlotDto> slots,
            List<BlockedSlotDto> blockedSlots,
            Instant checkedAt
    ) {}

    public record BlockedSlotPreviewDto(
            int affectedBookingCount,
            int affectedOfferCount,
            List<String> affectedReferences
    ) {}

    public record UpsertResourceRequest(
            @NotBlank @Size(max = 140) String name,
            @NotBlank @Size(max = 40) String code,
            @NotNull Long categoryId,
            Long departmentId,
            @NotBlank @Size(max = 120) String building,
            @Size(max = 30) String floor,
            @Size(max = 40) String roomNumber,
            @Min(1) @Max(5000) int capacity,
            BookingMode bookingMode,
            String description,
            List<String> facilities,
            String bookingRules,
            String imageUrl,
            List<String> galleryUrls,
            @Min(15) @Max(720) int minBookingMinutes,
            @Min(30) @Max(1440) int maxBookingMinutes,
            @Min(15) @Max(240) int slotIncrementMinutes,
            boolean requiresApproval,
            @Min(1) @Max(365) int maxAdvanceDays,
            ResourceStatus status,
            List<ScheduleRequest> schedules
    ) {}

    public record ScheduleRequest(
            @NotNull DayOfWeek dayOfWeek,
            @NotNull LocalTime openTime,
            @NotNull LocalTime closeTime,
            boolean closed
    ) {}

    public record CreateBlockedSlotRequest(
            @NotNull LocalDateTime startDateTime,
            @NotNull LocalDateTime endDateTime,
            @NotBlank @Size(max = 500) String reason,
            BlockType blockType
    ) {}
}

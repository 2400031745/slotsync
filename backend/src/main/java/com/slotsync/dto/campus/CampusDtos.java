package com.slotsync.dto.campus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class CampusDtos {
    private CampusDtos() {}

    public record BuildingMapNodeDto(
            String building,
            long totalResources,
            long activeResources,
            long currentlyOccupied,
            long upcomingEvents,
            int totalCapacity,
            List<String> topResourceNames
    ) {}

    public record CompanionResourceDto(
            Long id,
            String name,
            String code,
            String categoryName,
            String building,
            int capacity,
            String imageUrl,
            String reason
    ) {}

    public record ClubDto(
            Long id,
            String code,
            String name,
            String category,
            String building,
            String description,
            String leadEmail,
            String accentColor,
            int memberCount,
            boolean joined
    ) {}

    public record EventDto(
            Long id,
            String title,
            String description,
            Long clubId,
            String clubName,
            Long bookingId,
            String bookingReference,
            Long resourceId,
            String resourceName,
            String building,
            String organizerName,
            LocalDate eventDate,
            LocalTime startTime,
            LocalTime endTime,
            int maxAttendees,
            int rsvpCount,
            String category,
            String status,
            boolean rsvped
    ) {}

    public record CreateEventRequest(
            @NotBlank @Size(min = 3, max = 160) String title,
            @Size(max = 1000) String description,
            @NotNull Long bookingId,
            Long clubId,
            @Min(5) @Max(5000) Integer maxAttendees,
            String category
    ) {}

    public record ReliabilityScoreDto(
            int score,
            String tier,
            long totalBookings,
            long completedBookings,
            long checkedInBookings,
            long cancelledBookings,
            long noShowBookings,
            String summary
    ) {}
}

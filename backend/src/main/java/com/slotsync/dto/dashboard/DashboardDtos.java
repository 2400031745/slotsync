package com.slotsync.dto.dashboard;

import com.slotsync.dto.booking.BookingDtos.BookingDto;
import com.slotsync.dto.resource.ResourceDtos.ResourceDto;

import java.time.Instant;
import java.util.List;

public final class DashboardDtos {
    private DashboardDtos() {}

    public record DailyTrendPoint(String label, String date, long bookings, long cancellations) {}

    public record ResourceUtilizationPoint(
            Long resourceId,
            String resourceName,
            String resourceCode,
            String categoryName,
            double bookedHours,
            double availableHours,
            double utilizationPercentage,
            long bookingCount
    ) {}

    public record CategoryDistributionPoint(String name, long value, String color) {}

    public record PeakHourPoint(int hour, String label, int bookingCount, double bookedMinutes) {}

    public record UserDashboardDto(
            String welcomeName,
            long totalBookings,
            long upcomingBookings,
            long activeBookings,
            long completedBookings,
            long waitingListRequests,
            long unreadNotifications,
            List<BookingDto> upcomingReservations,
            List<ResourceDto> recentlyAvailableResources,
            List<DailyTrendPoint> activityChart,
            List<BookingDto> recentActivity
    ) {}

    public record AdminDashboardDto(
            long totalUsers,
            long activeUsers,
            long totalResources,
            long activeResources,
            long totalBookings,
            long activeBookings,
            long pendingRequests,
            long activeWaitingList,
            double overallUtilizationPercent,
            double cancellationRatePercent,
            List<DailyTrendPoint> dailyBookings,
            List<ResourceUtilizationPoint> popularResources,
            List<CategoryDistributionPoint> bookingsByCategory,
            List<PeakHourPoint> peakHours
    ) {}

    public record AnalyticsDto(
            String period,
            double overallUtilizationPercent,
            double cancellationRatePercent,
            long totalBookingsInPeriod,
            long cancelledInPeriod,
            long noShowsInPeriod,
            List<DailyTrendPoint> dailyTrend,
            List<DailyTrendPoint> weeklyTrend,
            List<DailyTrendPoint> monthlyTrend,
            List<ResourceUtilizationPoint> resourceUtilization,
            List<CategoryDistributionPoint> categoryBreakdown,
            List<PeakHourPoint> peakHours
    ) {}

    public record AuditLogDto(
            Long id,
            Long actorId,
            String actorEmail,
            String actorRole,
            String action,
            String entityType,
            String entityId,
            String details,
            String ipAddress,
            Instant createdAt
    ) {}
}

package com.slotsync.dto.dev;

import com.slotsync.entity.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class DevDtos {
    private DevDtos() {}

    public record SiteSettingDto(
            String key,
            String value,
            String category,
            String description,
            boolean isPublic,
            Instant updatedAt
    ) {}

    public record UpdateSiteSettingsRequest(
            @NotNull Map<String, String> settings
    ) {}

    public record ChangeRoleRequest(
            @NotNull Role role
    ) {}

    public record BroadcastRequest(
            @NotBlank @Size(min = 3, max = 160) String title,
            @NotBlank @Size(min = 5, max = 700) String message,
            Role targetRole // null = all active users
    ) {}

    public record DepartmentRequest(
            @NotBlank @Size(max = 20) String code,
            @NotBlank @Size(max = 120) String name,
            @NotBlank @Size(max = 120) String building,
            @Size(max = 500) String description
    ) {}

    public record CategoryRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 100) String slug,
            @Size(max = 500) String description,
            @Size(max = 60) String icon,
            @Size(max = 20) String colorHex,
            boolean requiresApprovalDefault
    ) {}

    public record RoleCapabilityRow(
            String capability,
            boolean student,
            boolean faculty,
            boolean admin,
            boolean dev,
            String notes
    ) {}

    public record DevSystemOverviewDto(
            long totalUsers,
            long devCount,
            long adminCount,
            long facultyCount,
            long studentCount,
            long totalResources,
            long totalDepartments,
            long totalCategories,
            long totalBookings,
            long activeWaitlist,
            long totalNotifications,
            long totalAuditLogs,
            boolean maintenanceMode,
            boolean registrationOpen,
            int waitlistOfferExpiryMinutes,
            int bookingReminderMinutes,
            String javaVersion,
            List<RoleCapabilityRow> roleMatrix
    ) {}
}

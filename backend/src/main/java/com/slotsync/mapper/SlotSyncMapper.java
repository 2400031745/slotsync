package com.slotsync.mapper;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.dto.auth.UserDto;
import com.slotsync.dto.booking.BookingDtos.BookingDto;
import com.slotsync.dto.dashboard.DashboardDtos.AuditLogDto;
import com.slotsync.dto.notification.NotificationDtos.NotificationDto;
import com.slotsync.dto.resource.ResourceDtos.*;
import com.slotsync.dto.waitlist.WaitlistDtos.WaitingListDto;
import com.slotsync.entity.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;

@Component
@RequiredArgsConstructor
public class SlotSyncMapper {

    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {};
    private final ObjectMapper objectMapper;

    public UserDto toUserDto(User u) {
        return new UserDto(
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getUniversityId(),
                u.getRole(),
                u.getDepartment() != null ? u.getDepartment().getId() : null,
                u.getDepartment() != null ? u.getDepartment().getCode() : null,
                u.getDepartment() != null ? u.getDepartment().getName() : null,
                u.isActive(),
                u.getPhone(),
                u.getBio(),
                u.getLastLoginAt(),
                u.getCreatedAt()
        );
    }

    public DepartmentDto toDepartmentDto(Department d) {
        return new DepartmentDto(d.getId(), d.getCode(), d.getName(), d.getBuilding(), d.getDescription());
    }

    public CategoryDto toCategoryDto(ResourceCategory c) {
        return new CategoryDto(c.getId(), c.getName(), c.getSlug(), c.getDescription(),
                c.getIcon(), c.getColorHex(), c.isRequiresApprovalDefault());
    }

    public ResourceDto toResourceDto(Resource r) {
        return new ResourceDto(
                r.getId(),
                r.getName(),
                r.getCode(),
                r.getCategory() != null ? r.getCategory().getId() : null,
                r.getCategory() != null ? r.getCategory().getName() : null,
                r.getCategory() != null ? r.getCategory().getSlug() : null,
                r.getCategory() != null ? r.getCategory().getColorHex() : null,
                r.getDepartment() != null ? r.getDepartment().getId() : null,
                r.getDepartment() != null ? r.getDepartment().getCode() : null,
                r.getDepartment() != null ? r.getDepartment().getName() : null,
                r.getBuilding(),
                r.getFloor(),
                r.getRoomNumber(),
                r.getCapacity(),
                r.getBookingMode(),
                r.getDescription(),
                readJsonList(r.getFacilities()),
                r.getBookingRules(),
                r.getImageUrl(),
                readJsonList(r.getGalleryUrls()),
                r.getMinBookingMinutes(),
                r.getMaxBookingMinutes(),
                r.getSlotIncrementMinutes(),
                r.isRequiresApproval(),
                r.getMaxAdvanceDays(),
                r.getStatus()
        );
    }

    public ScheduleDto toScheduleDto(ResourceSchedule s) {
        return new ScheduleDto(s.getId(), s.getDayOfWeek(), s.getOpenTime(), s.getCloseTime(), s.isClosed());
    }

    public BlockedSlotDto toBlockedSlotDto(BlockedSlot b) {
        return new BlockedSlotDto(
                b.getId(),
                b.getResource().getId(),
                b.getStartDateTime(),
                b.getEndDateTime(),
                b.getReason(),
                b.getBlockType(),
                b.getCreatedBy() != null ? b.getCreatedBy().getFullName() : null
        );
    }

    public BookingDto toBookingDto(Booking b) {
        Resource r = b.getResource();
        User u = b.getUser();
        return new BookingDto(
                b.getId(),
                b.getBookingReference(),
                r.getId(),
                r.getName(),
                r.getCode(),
                r.getCategory() != null ? r.getCategory().getName() : null,
                r.getBuilding(),
                r.getRoomNumber(),
                r.getImageUrl(),
                u.getId(),
                u.getFullName(),
                u.getEmail(),
                u.getUniversityId(),
                u.getRole().name(),
                b.getBookingDate(),
                b.getStartTime(),
                b.getEndTime(),
                b.getStartDateTime(),
                b.getEndDateTime(),
                b.getPurpose(),
                b.getAttendeeCount(),
                b.getSeatsReserved(),
                b.getStatus(),
                b.getQrToken(),
                b.getCheckedInAt(),
                b.getCancellationReason(),
                b.getCancelledAt(),
                b.getApprovedAt(),
                b.getCreatedAt(),
                b.getRecurrenceGroupId()
        );
    }

    public WaitingListDto toWaitingListDto(WaitingListEntry w, Integer queuePosition) {
        return toWaitingListDto(w, queuePosition, null, null, null, null);
    }

    public WaitingListDto toWaitingListDto(WaitingListEntry w,
                                           Integer queuePosition,
                                           Double waitDurationScore,
                                           Double urgencyScore,
                                           Double failedAttemptsScore,
                                           Double fairnessScore) {
        return new WaitingListDto(
                w.getId(),
                w.getResource().getId(),
                w.getResource().getName(),
                w.getResource().getCode(),
                w.getResource().getBuilding(),
                w.getResource().getImageUrl(),
                w.getUser().getId(),
                w.getUser().getFullName(),
                w.getUser().getEmail(),
                w.getUser().getRole().name(),
                w.getRequestedDate(),
                w.getRequestedStartTime(),
                w.getRequestedEndTime(),
                w.getStartDateTime(),
                w.getEndDateTime(),
                w.getSeatsRequested(),
                w.getPurpose(),
                w.getUrgencyLevel(),
                w.getPreviousFailedAttempts(),
                w.getFairnessAdjustmentScore(),
                w.getPriorityScore(),
                w.getStatus(),
                w.getOfferExpiresAt(),
                w.getAcceptedBooking() != null ? w.getAcceptedBooking().getId() : null,
                w.getAcceptedBooking() != null ? w.getAcceptedBooking().getBookingReference() : null,
                queuePosition,
                w.getCreatedAt(),
                waitDurationScore,
                urgencyScore,
                failedAttemptsScore,
                fairnessScore
        );
    }

    public NotificationDto toNotificationDto(Notification n) {
        return new NotificationDto(
                n.getId(),
                n.getType(),
                n.getTitle(),
                n.getMessage(),
                n.getReferenceType(),
                n.getReferenceId(),
                n.isRead(),
                n.getReadAt(),
                n.getCreatedAt()
        );
    }

    public AuditLogDto toAuditLogDto(AuditLog a) {
        return new AuditLogDto(
                a.getId(),
                a.getActor() != null ? a.getActor().getId() : null,
                a.getActorEmail(),
                a.getActorRole(),
                a.getAction(),
                a.getEntityType(),
                a.getEntityId(),
                a.getDetails(),
                a.getIpAddress(),
                a.getCreatedAt()
        );
    }

    public String writeJsonList(List<String> values) {
        if (values == null) {
            return "[]";
        }
        try {
            return objectMapper.writeValueAsString(values);
        } catch (Exception ex) {
            return "[]";
        }
    }

    public List<String> readJsonList(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyList();
        }
        try {
            return objectMapper.readValue(json, STRING_LIST);
        } catch (Exception ex) {
            return Collections.emptyList();
        }
    }
}

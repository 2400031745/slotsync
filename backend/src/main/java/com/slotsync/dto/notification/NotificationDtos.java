package com.slotsync.dto.notification;

import com.slotsync.entity.NotificationType;

import java.time.Instant;
import java.util.List;

public final class NotificationDtos {
    private NotificationDtos() {}

    public record NotificationDto(
            Long id,
            NotificationType type,
            String title,
            String message,
            String referenceType,
            Long referenceId,
            boolean read,
            Instant readAt,
            Instant createdAt
    ) {}

    public record NotificationPageDto(
            List<NotificationDto> content,
            long unreadCount,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {}
}

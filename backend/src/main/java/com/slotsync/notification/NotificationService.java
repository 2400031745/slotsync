package com.slotsync.notification;

import com.slotsync.dto.notification.NotificationDtos.NotificationDto;
import com.slotsync.dto.notification.NotificationDtos.NotificationPageDto;
import com.slotsync.entity.Notification;
import com.slotsync.entity.NotificationType;
import com.slotsync.entity.User;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final SlotSyncMapper mapper;

    @Transactional
    public void sendIdempotent(User user,
                               NotificationType type,
                               String title,
                               String message,
                               String referenceType,
                               Long referenceId,
                               String idempotencyKey) {
        if (idempotencyKey != null && notificationRepository.existsByIdempotencyKey(idempotencyKey)) {
            return;
        }
        Notification notification = Notification.builder()
                .user(user)
                .type(type)
                .title(title)
                .message(message)
                .referenceType(referenceType)
                .referenceId(referenceId)
                .idempotencyKey(idempotencyKey)
                .read(false)
                .build();
        notificationRepository.save(notification);
    }

    @Transactional
    public void send(User user, NotificationType type, String title, String message,
                     String referenceType, Long referenceId) {
        sendIdempotent(user, type, title, message, referenceType, referenceId, null);
    }

    @Transactional(readOnly = true)
    public NotificationPageDto getUserNotifications(Long userId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Page<Notification> result = notificationRepository.findByUserIdOrderByCreatedAtDesc(
                userId, PageRequest.of(Math.max(page, 0), safeSize));
        List<NotificationDto> content = result.getContent().stream().map(mapper::toNotificationDto).toList();
        long unread = notificationRepository.countByUserIdAndReadFalse(userId);
        return new NotificationPageDto(content, unread, result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional
    public NotificationDto markAsRead(Long notificationId, Long userId) {
        Notification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found."));
        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(Instant.now());
            notificationRepository.save(notification);
        }
        return mapper.toNotificationDto(notification);
    }

    @Transactional
    public int markAllAsRead(Long userId) {
        Page<Notification> page = notificationRepository.findByUserIdOrderByCreatedAtDesc(
                userId, PageRequest.of(0, 200));
        Instant now = Instant.now();
        int updated = 0;
        for (Notification n : page.getContent()) {
            if (!n.isRead()) {
                n.setRead(true);
                n.setReadAt(now);
                updated++;
            }
        }
        if (updated > 0) {
            notificationRepository.saveAll(page.getContent());
        }
        return updated;
    }

    @Transactional(readOnly = true)
    public long countUnread(Long userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }
}

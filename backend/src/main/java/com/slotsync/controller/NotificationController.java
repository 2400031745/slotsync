package com.slotsync.controller;

import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.notification.NotificationDtos.NotificationDto;
import com.slotsync.dto.notification.NotificationDtos.NotificationPageDto;
import com.slotsync.notification.NotificationService;
import com.slotsync.security.UserPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications")
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ApiResponse<NotificationPageDto> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(notificationService.getUserNotifications(principal.getId(), page, size));
    }

    @PatchMapping("/{id}/read")
    public ApiResponse<NotificationDto> markRead(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        return ApiResponse.ok(notificationService.markAsRead(id, principal.getId()));
    }

    @PatchMapping("/read-all")
    public ApiResponse<Map<String, Integer>> markAllRead(@AuthenticationPrincipal UserPrincipal principal) {
        int count = notificationService.markAllAsRead(principal.getId());
        return ApiResponse.ok("All notifications marked as read.", Map.of("updated", count));
    }
}

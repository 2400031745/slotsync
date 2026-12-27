package com.slotsync.controller;

import com.slotsync.dto.auth.UserDto;
import com.slotsync.dto.booking.BookingDtos.BookingDto;
import com.slotsync.dto.booking.BookingDtos.CancelBookingRequest;
import com.slotsync.dto.booking.BookingDtos.RejectBookingRequest;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.dto.dashboard.DashboardDtos.AdminDashboardDto;
import com.slotsync.dto.dashboard.DashboardDtos.AnalyticsDto;
import com.slotsync.dto.dashboard.DashboardDtos.AuditLogDto;
import com.slotsync.dto.resource.ResourceDtos.BlockedSlotDto;
import com.slotsync.dto.resource.ResourceDtos.BlockedSlotPreviewDto;
import com.slotsync.dto.resource.ResourceDtos.CreateBlockedSlotRequest;
import com.slotsync.dto.resource.ResourceDtos.ResourceDto;
import com.slotsync.dto.resource.ResourceDtos.UpsertResourceRequest;
import com.slotsync.dto.waitlist.WaitlistDtos.WaitingListDto;
import com.slotsync.entity.BookingStatus;
import com.slotsync.entity.Role;
import com.slotsync.entity.User;
import com.slotsync.entity.WaitingListStatus;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.*;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasAnyRole('ADMIN', 'DEV')")
@RequiredArgsConstructor
@Tag(name = "Administration")
public class AdminController {

    private final DashboardAnalyticsService dashboardAnalyticsService;
    private final ResourceService resourceService;
    private final BookingService bookingService;
    private final WaitingListService waitingListService;
    private final FileStorageService fileStorageService;
    private final UserRepository userRepository;

    @GetMapping("/dashboard")
    public ApiResponse<AdminDashboardDto> dashboard() {
        return ApiResponse.ok(dashboardAnalyticsService.getAdminDashboard());
    }

    @GetMapping("/analytics")
    public ApiResponse<AnalyticsDto> analytics(@RequestParam(defaultValue = "monthly") String period) {
        return ApiResponse.ok(dashboardAnalyticsService.getAnalytics(period));
    }

    @GetMapping("/users")
    public ApiResponse<PageResponse<UserDto>> users(
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) Boolean active,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ApiResponse.ok(dashboardAnalyticsService.listUsers(role, active, search, page, size));
    }

    @PatchMapping("/users/{id}/status")
    public ApiResponse<UserDto> setUserStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestParam boolean active,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok(
                active ? "User activated." : "User deactivated.",
                dashboardAnalyticsService.setUserActive(id, active, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest))
        );
    }

    @GetMapping("/bookings")
    public ApiResponse<PageResponse<BookingDto>> bookings(
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) Long resourceId,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ApiResponse.ok(bookingService.searchAdminBookings(
                status, resourceId, userId, fromDate, toDate, search, page, size));
    }

    @PatchMapping("/bookings/{id}/approve")
    public ApiResponse<BookingDto> approveBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok("Booking approved.",
                bookingService.approveBooking(id, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest)));
    }

    @PatchMapping("/bookings/{id}/reject")
    public ApiResponse<BookingDto> rejectBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody RejectBookingRequest request,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok("Booking rejected.",
                bookingService.rejectBooking(id, request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest)));
    }

    @PatchMapping("/bookings/{id}/cancel")
    public ApiResponse<BookingDto> cancelBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody(required = false) CancelBookingRequest request,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok("Booking cancelled.",
                bookingService.cancelBooking(id, request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest)));
    }

    @PostMapping("/resources")
    public ResponseEntity<ApiResponse<ResourceDto>> createResource(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpsertResourceRequest request,
            HttpServletRequest httpRequest
    ) {
        ResourceDto created = resourceService.createResource(
                request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Resource created successfully.", created));
    }

    @PutMapping("/resources/{id}")
    public ApiResponse<ResourceDto> updateResource(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpsertResourceRequest request,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok("Resource updated successfully.",
                resourceService.updateResource(id, request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest)));
    }

    @DeleteMapping("/resources/{id}")
    public ApiResponse<Void> deactivateResource(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        resourceService.deactivateResource(id, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Resource deactivated.", null);
    }

    @PostMapping("/resources/upload-image")
    public ApiResponse<Map<String, String>> uploadImage(@RequestParam("file") MultipartFile file) {
        String url = fileStorageService.storeImage(file);
        return ApiResponse.ok("Image uploaded.", Map.of("url", url));
    }

    @GetMapping("/resources/{id}/blocked-slots/preview")
    public ApiResponse<BlockedSlotPreviewDto> previewBlockedSlot(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime start,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) java.time.LocalDateTime end
    ) {
        return ApiResponse.ok(resourceService.previewBlockedSlot(id, start, end));
    }

    @PostMapping("/resources/{id}/blocked-slots")
    public ResponseEntity<ApiResponse<BlockedSlotDto>> addBlockedSlot(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody CreateBlockedSlotRequest request,
            HttpServletRequest httpRequest
    ) {
        BlockedSlotDto created = resourceService.addBlockedSlot(
                id, request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Blocked slot added.", created));
    }

    @DeleteMapping("/resources/{id}/blocked-slots/{blockId}")
    public ApiResponse<Void> deleteBlockedSlot(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @PathVariable Long blockId,
            HttpServletRequest httpRequest
    ) {
        resourceService.deleteBlockedSlot(id, blockId, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Blocked slot removed.", null);
    }

    @GetMapping("/waiting-list")
    public ApiResponse<PageResponse<WaitingListDto>> waitlist(
            @RequestParam(required = false) WaitingListStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size
    ) {
        return ApiResponse.ok(waitingListService.getAllWaitlist(status, page, size));
    }

    @GetMapping("/audit-logs")
    public ApiResponse<PageResponse<AuditLogDto>> auditLogs(
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String actorEmail,
            @RequestParam(required = false) String entityType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(dashboardAnalyticsService.listAuditLogs(action, actorEmail, entityType, page, size));
    }

    private User loadUser(Long id) {
        return userRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }
}

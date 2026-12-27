package com.slotsync.controller;

import com.slotsync.dto.auth.UserDto;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.dev.DevDtos.*;
import com.slotsync.dto.resource.ResourceDtos.CategoryDto;
import com.slotsync.dto.resource.ResourceDtos.DepartmentDto;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.*;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.AuditLogService;
import com.slotsync.service.SiteSettingsService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Exclusive Web Developer (DEV) Control Plane.
 * Strictly protected by ROLE_DEV (maximum 1 account enforced in service + DB unique constraint).
 */
@RestController
@RequestMapping("/api/dev")
@PreAuthorize("hasRole('DEV')")
@RequiredArgsConstructor
@Tag(name = "Developer Control Plane")
public class DevController {

    private final SiteSettingsService siteSettingsService;
    private final UserRepository userRepository;
    private final ResourceRepository resourceRepository;
    private final DepartmentRepository departmentRepository;
    private final ResourceCategoryRepository categoryRepository;
    private final BookingRepository bookingRepository;
    private final WaitingListRepository waitingListRepository;
    private final NotificationRepository notificationRepository;
    private final AuditLogRepository auditLogRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final NotificationService notificationService;
    private final com.slotsync.notification.EmailService emailService;
    private final AuditLogService auditLogService;
    private final SlotSyncMapper mapper;

    @GetMapping("/system-overview")
    public ApiResponse<DevSystemOverviewDto> systemOverview() {
        List<RoleCapabilityRow> matrix = List.of(
                new RoleCapabilityRow("Explore resources & live slots", true, true, true, true, "Read-only public catalog"),
                new RoleCapabilityRow("Create/cancel own bookings & QR check-in", true, true, true, true, "Subject to conflict & capacity locks"),
                new RoleCapabilityRow("Join waitlist & accept timed offers", true, true, true, true, "Student urgency capped at HIGH"),
                new RoleCapabilityRow("Request CRITICAL queue urgency", false, true, true, true, "Anti-manipulation guard for students"),
                new RoleCapabilityRow("Approve/reject/cancel any booking", false, false, true, true, "Operational moderation"),
                new RoleCapabilityRow("Create/edit resources & maintenance blocks", false, false, true, true, "Notifies affected bookings"),
                new RoleCapabilityRow("Activate/deactivate Student & Faculty", false, false, true, true, "ADMIN cannot touch DEV or peer ADMIN"),
                new RoleCapabilityRow("Promote/demote roles & manage ADMINs", false, false, false, true, "Exclusive to singleton DEV"),
                new RoleCapabilityRow("Delete users & hard-delete resources", false, false, false, true, "Destructive operations guarded"),
                new RoleCapabilityRow("Manage departments & categories", false, false, false, true, "Global taxonomy control"),
                new RoleCapabilityRow("Edit live site branding, banner & rules", false, false, false, true, "Persisted in site_settings"),
                new RoleCapabilityRow("Broadcast announcements & maintenance gate", false, false, false, true, "DEV always bypasses maintenance")
        );

        long activeWaitlist = waitingListRepository.countByStatus(WaitingListStatus.WAITING)
                + waitingListRepository.countByStatus(WaitingListStatus.OFFERED);

        return ApiResponse.ok(new DevSystemOverviewDto(
                userRepository.count(),
                userRepository.countByRole(Role.DEV),
                userRepository.countByRole(Role.ADMIN),
                userRepository.countByRole(Role.FACULTY),
                userRepository.countByRole(Role.STUDENT),
                resourceRepository.count(),
                departmentRepository.count(),
                categoryRepository.count(),
                bookingRepository.count(),
                activeWaitlist,
                notificationRepository.count(),
                auditLogRepository.count(),
                siteSettingsService.isBooleanEnabled("maintenance_mode", false),
                siteSettingsService.isBooleanEnabled("registration_open", true),
                siteSettingsService.getOfferExpiryMinutes(),
                siteSettingsService.getReminderLeadMinutes(),
                System.getProperty("java.version"),
                matrix
        ));
    }

    @GetMapping("/mail-status")
    public ApiResponse<Map<String, Object>> mailStatus() {
        return ApiResponse.ok(Map.of(
                "emailConfigured", emailService.isEmailConfigured(),
                "brevoConfigured", emailService.isBrevoConfigured(),
                "smtpConfigured", emailService.isSmtpConfigured(),
                "provider", emailService.getDeliveryProvider(),
                "senderMasked", emailService.getMaskedSenderAddress(),
                "port", emailService.isBrevoConfigured() ? 443 : 587,
                "lastDeliveryStatus", emailService.getLastDeliveryStatus(),
                "lastDeliveryError", emailService.getLastDeliveryError(),
                "lastDeliveryAt", emailService.getLastDeliveryAt()
        ));
    }

    @GetMapping("/site-settings")
    public ApiResponse<List<SiteSettingDto>> getSettings() {
        return ApiResponse.ok(siteSettingsService.getAllSettings());
    }

    @PutMapping("/site-settings")
    public ApiResponse<List<SiteSettingDto>> updateSettings(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateSiteSettingsRequest req,
            HttpServletRequest httpRequest
    ) {
        User dev = loadUser(principal.getId());
        return ApiResponse.ok("Site settings updated live.",
                siteSettingsService.updateSettings(req.settings(), dev, RequestUtils.clientIp(httpRequest)));
    }

    @PatchMapping("/users/{id}/role")
    @Transactional
    public ApiResponse<UserDto> changeUserRole(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody ChangeRoleRequest req,
            HttpServletRequest httpRequest
    ) {
        User dev = loadUser(principal.getId());
        User target = userRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));

        if (target.getId().equals(dev.getId()) && req.role() != Role.DEV) {
            throw new BadRequestException("The singleton DEV account cannot demote itself.");
        }
        if (req.role() == Role.DEV && !target.getId().equals(dev.getId())) {
            throw new SlotSyncException(HttpStatus.CONFLICT,
                    "Limit reached: strictly 1 DEV account is permitted across SlotSync.");
        }

        Role oldRole = target.getRole();
        target.setRole(req.role());
        target = userRepository.save(target);
        if (oldRole != req.role()) {
            refreshTokenRepository.revokeAllForUser(target.getId(), java.time.Instant.now());
        }

        auditLogService.record(dev, "DEV_USER_ROLE_CHANGED", "USER", String.valueOf(target.getId()),
                target.getEmail() + ": " + oldRole + " -> " + req.role(), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("User role updated to " + req.role() + ".", mapper.toUserDto(target));
    }

    @DeleteMapping("/users/{id}")
    @Transactional
    public ApiResponse<Void> deleteUser(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        User dev = loadUser(principal.getId());
        User target = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        if (target.getId().equals(dev.getId()) || target.getRole() == Role.DEV) {
            throw new BadRequestException("The singleton DEV account cannot be deleted.");
        }
        String email = target.getEmail();
        // Clean dependent bookings/history for hard removal
        bookingRepository.findUserBookings(id, null, null, null,
                        org.springframework.data.domain.PageRequest.of(0, 1000))
                .getContent().forEach(bookingRepository::delete);
        userRepository.delete(target);

        auditLogService.record(dev, "DEV_USER_DELETED", "USER", String.valueOf(id),
                "Hard-deleted user account " + email, RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("User account permanently removed.", null);
    }

    @PostMapping("/broadcast")
    @Transactional
    public ApiResponse<Map<String, Integer>> broadcast(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody BroadcastRequest req,
            HttpServletRequest httpRequest
    ) {
        User dev = loadUser(principal.getId());
        List<User> recipients = req.targetRole() != null
                ? userRepository.findAll().stream().filter(u -> u.isActive() && u.getRole() == req.targetRole()).toList()
                : userRepository.findAll().stream().filter(User::isActive).toList();

        for (User u : recipients) {
            notificationService.send(u, NotificationType.SYSTEM, req.title().trim(), req.message().trim(),
                    "BROADCAST", dev.getId());
        }

        auditLogService.record(dev, "DEV_BROADCAST_SENT", "NOTIFICATION",
                req.targetRole() != null ? req.targetRole().name() : "ALL",
                "Sent '" + req.title() + "' to " + recipients.size() + " users", RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Broadcast delivered to " + recipients.size() + " active users.",
                Map.of("recipients", recipients.size()));
    }

    @PostMapping("/departments")
    @Transactional
    public ResponseEntity<ApiResponse<DepartmentDto>> createDepartment(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody DepartmentRequest req,
            HttpServletRequest httpRequest
    ) {
        if (departmentRepository.findByCodeIgnoreCase(req.code().trim()).isPresent()) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "Department code already exists.");
        }
        Department d = departmentRepository.save(Department.builder()
                .code(req.code().trim().toUpperCase())
                .name(req.name().trim())
                .building(req.building().trim())
                .description(req.description())
                .build());
        auditLogService.record(loadUser(principal.getId()), "DEV_DEPARTMENT_CREATED", "DEPARTMENT",
                String.valueOf(d.getId()), d.getCode() + " - " + d.getName(), RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Department created.", mapper.toDepartmentDto(d)));
    }

    @DeleteMapping("/departments/{id}")
    @Transactional
    public ApiResponse<Void> deleteDepartment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        Department d = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found."));
        departmentRepository.delete(d);
        auditLogService.record(loadUser(principal.getId()), "DEV_DEPARTMENT_DELETED", "DEPARTMENT",
                String.valueOf(id), "Deleted " + d.getCode(), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Department removed.", null);
    }

    @PostMapping("/categories")
    @Transactional
    public ResponseEntity<ApiResponse<CategoryDto>> createCategory(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CategoryRequest req,
            HttpServletRequest httpRequest
    ) {
        String slug = req.slug().trim().toLowerCase().replaceAll("[^a-z0-9-]", "-");
        if (categoryRepository.findBySlugIgnoreCase(slug).isPresent()) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "Category slug already exists.");
        }
        ResourceCategory c = categoryRepository.save(ResourceCategory.builder()
                .name(req.name().trim())
                .slug(slug)
                .description(req.description())
                .icon(req.icon() != null && !req.icon().isBlank() ? req.icon().trim() : "Layers")
                .colorHex(req.colorHex() != null && !req.colorHex().isBlank() ? req.colorHex().trim() : "#0047AB")
                .requiresApprovalDefault(req.requiresApprovalDefault())
                .build());
        auditLogService.record(loadUser(principal.getId()), "DEV_CATEGORY_CREATED", "CATEGORY",
                String.valueOf(c.getId()), c.getName(), RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Category created.", mapper.toCategoryDto(c)));
    }

    @DeleteMapping("/categories/{id}")
    @Transactional
    public ApiResponse<Void> deleteCategory(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        ResourceCategory c = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found."));
        try {
            categoryRepository.delete(c);
            categoryRepository.flush();
        } catch (Exception ex) {
            throw new BadRequestException("Cannot delete a category that still has resources assigned.");
        }
        auditLogService.record(loadUser(principal.getId()), "DEV_CATEGORY_DELETED", "CATEGORY",
                String.valueOf(id), "Deleted " + c.getName(), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Category deleted.", null);
    }

    private User loadUser(Long id) {
        return userRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }
}

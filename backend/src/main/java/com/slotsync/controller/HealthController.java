package com.slotsync.controller;

import com.slotsync.dto.common.ApiResponse;
import com.slotsync.entity.ResourceStatus;
import com.slotsync.repository.BookingRepository;
import com.slotsync.repository.DepartmentRepository;
import com.slotsync.repository.ResourceCategoryRepository;
import com.slotsync.repository.ResourceRepository;
import com.slotsync.service.SiteSettingsService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@Tag(name = "Health & Metadata")
public class HealthController {

    private final ResourceRepository resourceRepository;
    private final ResourceCategoryRepository categoryRepository;
    private final DepartmentRepository departmentRepository;
    private final BookingRepository bookingRepository;
    private final SiteSettingsService siteSettingsService;

    @GetMapping("/health")
    public ApiResponse<Map<String, Object>> health() {
        return ApiResponse.ok("SlotSync API is healthy", Map.of(
                "status", "UP",
                "service", "slotsync-backend",
                "timestamp", Instant.now().toString()
        ));
    }

    @GetMapping("/meta/stats")
    public ApiResponse<Map<String, Long>> publicStats() {
        return ApiResponse.ok(Map.of(
                "activeResources", resourceRepository.countByStatus(ResourceStatus.ACTIVE),
                "categories", categoryRepository.count(),
                "departments", departmentRepository.count(),
                "totalBookings", bookingRepository.count()
        ));
    }

    @GetMapping("/meta/site-config")
    public ApiResponse<Map<String, String>> siteConfig() {
        return ApiResponse.ok(siteSettingsService.getPublicConfigMap());
    }
}

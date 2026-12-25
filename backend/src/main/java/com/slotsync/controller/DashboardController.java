package com.slotsync.controller;

import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.dashboard.DashboardDtos.UserDashboardDto;
import com.slotsync.entity.User;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.DashboardAnalyticsService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
@Tag(name = "User Dashboard")
public class DashboardController {

    private final DashboardAnalyticsService dashboardAnalyticsService;
    private final UserRepository userRepository;

    @GetMapping("/me")
    public ApiResponse<UserDashboardDto> myDashboard(@AuthenticationPrincipal UserPrincipal principal) {
        User user = userRepository.findWithDepartmentById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        return ApiResponse.ok(dashboardAnalyticsService.getUserDashboard(user));
    }
}

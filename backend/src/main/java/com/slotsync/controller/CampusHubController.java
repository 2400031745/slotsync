package com.slotsync.controller;

import com.slotsync.dto.campus.CampusDtos.*;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.resource.ResourceDtos.ResourceDto;
import com.slotsync.entity.User;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.CampusHubService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/campus")
@RequiredArgsConstructor
@Tag(name = "KL Campus Hub")
public class CampusHubController {

    private final CampusHubService campusHubService;
    private final UserRepository userRepository;

    @GetMapping("/map-summary")
    public ApiResponse<List<BuildingMapNodeDto>> mapSummary() {
        return ApiResponse.ok(campusHubService.getCampusMapSummary());
    }

    @GetMapping("/resources/{id}/companions")
    public ApiResponse<List<CompanionResourceDto>> companions(@PathVariable Long id) {
        return ApiResponse.ok(campusHubService.getCompanions(id));
    }

    @GetMapping("/clubs")
    public ApiResponse<List<ClubDto>> clubs(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(campusHubService.getClubs(principal != null ? principal.getId() : null));
    }

    @PostMapping("/clubs/{id}/toggle-join")
    public ApiResponse<ClubDto> toggleJoin(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        return ApiResponse.ok(campusHubService.toggleJoinClub(id, loadUser(principal.getId())));
    }

    @GetMapping("/events")
    public ApiResponse<List<EventDto>> events(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(campusHubService.getEvents(principal != null ? principal.getId() : null));
    }

    @PostMapping("/events")
    public ResponseEntity<ApiResponse<EventDto>> createEvent(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateEventRequest request,
            HttpServletRequest httpRequest
    ) {
        EventDto dto = campusHubService.createEventFromBooking(
                request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Campus event published and linked to your booking!", dto));
    }

    @PostMapping("/events/{id}/toggle-rsvp")
    public ApiResponse<EventDto> toggleRsvp(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        return ApiResponse.ok(campusHubService.toggleEventRsvp(id, loadUser(principal.getId())));
    }

    @GetMapping("/favorites")
    public ApiResponse<List<ResourceDto>> favorites(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(campusHubService.getFavorites(principal.getId()));
    }

    @GetMapping("/favorites/ids")
    public ApiResponse<Set<Long>> favoriteIds(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(campusHubService.getFavoriteIds(principal.getId()));
    }

    @PostMapping("/favorites/{resourceId}/toggle")
    public ApiResponse<Map<String, Object>> toggleFavorite(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long resourceId
    ) {
        return ApiResponse.ok(campusHubService.toggleFavorite(resourceId, principal.getId()));
    }

    @GetMapping("/reliability")
    public ApiResponse<ReliabilityScoreDto> reliability(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(campusHubService.getReliabilityScore(principal.getId()));
    }

    private User loadUser(Long id) {
        return userRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }
}

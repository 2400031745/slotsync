package com.slotsync.controller;

import com.slotsync.dto.booking.BookingDtos.BookingDto;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.waitlist.WaitlistDtos.JoinWaitlistRequest;
import com.slotsync.dto.waitlist.WaitlistDtos.WaitingListDto;
import com.slotsync.entity.User;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.WaitingListService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/waiting-list")
@RequiredArgsConstructor
@Tag(name = "Waiting List")
public class WaitingListController {

    private final WaitingListService waitingListService;
    private final UserRepository userRepository;

    @PostMapping
    public ResponseEntity<ApiResponse<WaitingListDto>> join(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody JoinWaitlistRequest request,
            HttpServletRequest httpRequest
    ) {
        WaitingListDto dto = waitingListService.joinWaitingList(
                request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Added to the smart waiting list.", dto));
    }

    @GetMapping("/my")
    public ApiResponse<List<WaitingListDto>> myEntries(@AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(waitingListService.getMyWaitlist(principal.getId()));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> cancel(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        waitingListService.cancelEntry(id, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Waiting-list entry removed.", null);
    }

    @PostMapping("/{id}/accept-offer")
    public ApiResponse<BookingDto> acceptOffer(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            HttpServletRequest httpRequest
    ) {
        BookingDto booking = waitingListService.acceptOffer(
                id, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest), idempotencyKey);
        return ApiResponse.ok("Offer accepted! Your booking has been created.", booking);
    }

    private User loadUser(Long id) {
        return userRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }
}

package com.slotsync.controller;

import com.slotsync.dto.booking.BookingDtos.ScannerRequest;
import com.slotsync.dto.booking.BookingDtos.ScannerResultDto;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.entity.User;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.BookingService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/**
 * Authorized QR Check-In Operator Scanner for Faculty, Admin, and DEV desk staff.
 * Never logs raw QR tokens and returns minimal non-PII check-in verification metadata.
 */
@RestController
@RequestMapping("/api/scanner")
@PreAuthorize("hasAnyRole('FACULTY', 'ADMIN', 'DEV')")
@RequiredArgsConstructor
@Tag(name = "QR Scanner")
public class ScannerController {

    private final BookingService bookingService;
    private final UserRepository userRepository;

    @PostMapping("/verify")
    public ApiResponse<ScannerResultDto> verify(@Valid @RequestBody ScannerRequest request) {
        ScannerResultDto result = bookingService.verifyForScanner(request.code());
        return ApiResponse.ok(result.message(), result);
    }

    @PostMapping("/check-in")
    public ApiResponse<ScannerResultDto> checkIn(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody ScannerRequest request,
            HttpServletRequest httpRequest
    ) {
        User operator = userRepository.findWithDepartmentById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        ScannerResultDto result = bookingService.checkInForScanner(
                request.code(), operator, RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok(result.message(), result);
    }
}

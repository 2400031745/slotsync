package com.slotsync.controller;

import com.slotsync.dto.booking.BookingDtos.BookingDto;
import com.slotsync.dto.booking.BookingDtos.CancelBookingRequest;
import com.slotsync.dto.booking.BookingDtos.CheckInRequest;
import com.slotsync.dto.booking.BookingDtos.CreateBookingRequest;
import com.slotsync.dto.booking.BookingDtos.RecurringBookingRequest;
import com.slotsync.dto.booking.BookingDtos.RecurringPreviewResponse;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.common.PageResponse;
import com.slotsync.entity.User;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.BookingService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
@RequiredArgsConstructor
@Tag(name = "Bookings")
public class BookingController {

    private final BookingService bookingService;
    private final UserRepository userRepository;

    @PostMapping
    public ResponseEntity<ApiResponse<BookingDto>> createBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
            @Valid @RequestBody CreateBookingRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = loadUser(principal.getId());
        BookingDto created = bookingService.createBooking(request, user, RequestUtils.clientIp(httpRequest), idempotencyKey);
        String message = created.status().name().equals("PENDING_APPROVAL")
                ? "Booking request submitted and pending admin approval."
                : "Booking confirmed! Your QR check-in pass is ready.";
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(message, created));
    }

    @PostMapping("/recurring/preview")
    @PreAuthorize("hasAnyRole('FACULTY', 'ADMIN', 'DEV')")
    public ApiResponse<RecurringPreviewResponse> previewRecurring(
            @Valid @RequestBody RecurringBookingRequest request
    ) {
        return ApiResponse.ok(bookingService.previewRecurringBooking(request));
    }

    @PostMapping("/recurring")
    @PreAuthorize("hasAnyRole('FACULTY', 'ADMIN', 'DEV')")
    public ResponseEntity<ApiResponse<List<BookingDto>>> createRecurring(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RecurringBookingRequest request,
            HttpServletRequest httpRequest
    ) {
        User user = loadUser(principal.getId());
        List<BookingDto> created = bookingService.createRecurringBooking(request, user, RequestUtils.clientIp(httpRequest));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Created " + created.size() + " weekly recurring reservations.", created));
    }

    @GetMapping("/my")
    public ApiResponse<PageResponse<BookingDto>> myBookings(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "ALL") String tab,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        return ApiResponse.ok(bookingService.getMyBookings(principal.getId(), tab, page, size));
    }

    @GetMapping("/{id}")
    public ApiResponse<BookingDto> getBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        return ApiResponse.ok(bookingService.getBookingById(id, loadUser(principal.getId())));
    }

    @PatchMapping("/{id}/cancel")
    public ApiResponse<BookingDto> cancelBooking(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @RequestBody(required = false) CancelBookingRequest request,
            HttpServletRequest httpRequest
    ) {
        BookingDto updated = bookingService.cancelBooking(
                id, request, loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Booking cancelled successfully.", updated);
    }

    @PostMapping("/check-in")
    public ApiResponse<BookingDto> checkIn(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CheckInRequest request,
            HttpServletRequest httpRequest
    ) {
        BookingDto updated = bookingService.checkInByQr(
                request.qrToken(), loadUser(principal.getId()), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Check-in completed successfully.", updated);
    }

    private User loadUser(Long id) {
        return userRepository.findWithDepartmentById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
    }
}

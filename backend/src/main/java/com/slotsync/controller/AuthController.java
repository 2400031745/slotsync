package com.slotsync.controller;

import com.slotsync.dto.auth.AuthMiscDtos.ForgotPasswordRequest;
import com.slotsync.dto.auth.AuthMiscDtos.UpdateProfileRequest;
import com.slotsync.dto.auth.AuthResponse;
import com.slotsync.dto.auth.LoginRequest;
import com.slotsync.dto.auth.OtpDtos.PendingOtpResponse;
import com.slotsync.dto.auth.OtpDtos.ResendOtpRequest;
import com.slotsync.dto.auth.OtpDtos.ResetPasswordWithOtpRequest;
import com.slotsync.dto.auth.OtpDtos.VerifyOtpRequest;
import com.slotsync.dto.auth.RegisterRequest;
import com.slotsync.dto.auth.UserDto;
import com.slotsync.dto.common.ApiResponse;
import com.slotsync.entity.User;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.AuthRateLimiter;
import com.slotsync.security.CookieHelper;
import com.slotsync.security.CsrfOriginGuard;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.AuthService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Tag(name = "Authentication")
public class AuthController {

    private final AuthService authService;
    private final AuthRateLimiter rateLimiter;
    private final CookieHelper cookieHelper;
    private final CsrfOriginGuard csrfOriginGuard;
    private final UserRepository userRepository;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<PendingOtpResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = RequestUtils.clientIp(httpRequest);
        enforceRateLimit("register:" + ip);
        enforceRateLimit("register-email:" + request.email().trim().toLowerCase());

        PendingOtpResponse pending = authService.initiateRegistration(request, ip);
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(ApiResponse.ok("Verification code generated. Complete email OTP verification to activate your account.", pending));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyOtp(
            @Valid @RequestBody VerifyOtpRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = RequestUtils.clientIp(httpRequest);
        enforceRateLimit("verify:" + ip);
        enforceRateLimit("verify-email:" + request.email().trim().toLowerCase());

        AuthService.AuthTokens tokens = authService.verifyRegistrationOtp(
                request, httpRequest.getHeader("User-Agent"), ip);
        ResponseCookie cookie = cookieHelper.buildRefreshCookie(tokens.rawRefreshToken());

        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(ApiResponse.ok("Email verified! Account created successfully.", tokens.response()));
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<ApiResponse<PendingOtpResponse>> resendOtp(
            @Valid @RequestBody ResendOtpRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = RequestUtils.clientIp(httpRequest);
        enforceRateLimit("resend:" + ip);
        enforceRateLimit("resend-email:" + request.email().trim().toLowerCase());

        PendingOtpResponse pending = authService.resendRegistrationOtp(request.email(), ip);
        return ResponseEntity.ok(ApiResponse.ok("A fresh verification code has been issued.", pending));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @Valid @RequestBody ResetPasswordWithOtpRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = RequestUtils.clientIp(httpRequest);
        enforceRateLimit("reset:" + ip);
        enforceRateLimit("reset-email:" + request.email().trim().toLowerCase());

        authService.resetPasswordWithOtp(request, ip);
        return ResponseEntity.ok(ApiResponse.ok("Password updated successfully. You may now sign in.", null));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = RequestUtils.clientIp(httpRequest);
        enforceRateLimit("login:" + ip);
        enforceRateLimit("login-email:" + request.email().trim().toLowerCase());

        AuthService.AuthTokens tokens = authService.login(
                request, httpRequest.getHeader("User-Agent"), ip);
        ResponseCookie cookie = cookieHelper.buildRefreshCookie(tokens.rawRefreshToken());

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie.toString())
                .body(ApiResponse.ok("Signed in successfully.", tokens.response()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refresh(HttpServletRequest httpRequest) {
        csrfOriginGuard.verify(httpRequest);
        String ip = RequestUtils.clientIp(httpRequest);
        String rawRefresh = cookieHelper.readRefreshCookie(httpRequest).orElse(null);

        try {
            AuthService.AuthTokens tokens = authService.refresh(
                    rawRefresh, httpRequest.getHeader("User-Agent"), ip);
            ResponseCookie cookie = cookieHelper.buildRefreshCookie(tokens.rawRefreshToken());

            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, cookie.toString())
                    .body(ApiResponse.ok("Token refreshed.", tokens.response()));
        } catch (SlotSyncException ex) {
            // Clear stale cookie on terminal expiry/revocation (never clear on 409 dual-tab grace)
            if (ex.getStatus() == HttpStatus.UNAUTHORIZED || ex.getStatus() == HttpStatus.FORBIDDEN) {
                ResponseCookie cleared = cookieHelper.clearRefreshCookie();
                return ResponseEntity.status(ex.getStatus())
                        .header(HttpHeaders.SET_COOKIE, cleared.toString())
                        .body(ApiResponse.error(ex.getMessage(), ex.getDetails()));
            }
            throw ex;
        }
    }

    @PostMapping("/heartbeat")
    public ResponseEntity<ApiResponse<java.util.Map<String, Object>>> heartbeat(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        csrfOriginGuard.verify(httpRequest);
        if (principal == null) {
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        String rawRefresh = cookieHelper.readRefreshCookie(httpRequest).orElse(null);
        return ResponseEntity.ok(ApiResponse.ok("Session active.",
                authService.recordHeartbeat(rawRefresh, principal.getId(), RequestUtils.clientIp(httpRequest))));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @AuthenticationPrincipal UserPrincipal principal,
            HttpServletRequest httpRequest
    ) {
        csrfOriginGuard.verify(httpRequest);
        String rawRefresh = cookieHelper.readRefreshCookie(httpRequest).orElse(null);
        User actor = principal != null ? userRepository.findById(principal.getId()).orElse(null) : null;

        authService.logout(rawRefresh, actor, RequestUtils.clientIp(httpRequest));
        ResponseCookie cleared = cookieHelper.clearRefreshCookie();

        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cleared.toString())
                .body(ApiResponse.ok("Signed out successfully.", null));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request,
            HttpServletRequest httpRequest
    ) {
        String ip = RequestUtils.clientIp(httpRequest);
        enforceRateLimit("forgot:" + ip);
        enforceRateLimit("forgot-email:" + request.email().trim().toLowerCase());
        String msg = authService.requestPasswordReset(request, ip);
        return ResponseEntity.ok(ApiResponse.ok(msg, null));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserDto>> me(@AuthenticationPrincipal UserPrincipal principal) {
        if (principal == null) {
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        return ResponseEntity.ok(ApiResponse.ok(authService.getCurrentUserProfile(principal.getId())));
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserDto>> updateProfile(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request,
            HttpServletRequest httpRequest
    ) {
        if (principal == null) {
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        UserDto updated = authService.updateProfile(
                principal.getId(), request, RequestUtils.clientIp(httpRequest));
        return ResponseEntity.ok(ApiResponse.ok("Profile updated successfully.", updated));
    }

    private void enforceRateLimit(String key) {
        if (!rateLimiter.allow(key)) {
            throw new SlotSyncException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many requests. Please wait " + rateLimiter.getWindowSeconds() + " seconds and try again.");
        }
    }
}

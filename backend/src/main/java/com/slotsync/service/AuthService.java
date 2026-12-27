package com.slotsync.service;

import com.slotsync.config.SlotSyncProperties;
import com.slotsync.dto.auth.AuthMiscDtos.ForgotPasswordRequest;
import com.slotsync.dto.auth.AuthMiscDtos.UpdateProfileRequest;
import com.slotsync.dto.auth.AuthResponse;
import com.slotsync.dto.auth.LoginRequest;
import com.slotsync.dto.auth.RegisterRequest;
import com.slotsync.dto.auth.UserDto;
import com.slotsync.dto.auth.OtpDtos.PendingOtpResponse;
import com.slotsync.dto.auth.OtpDtos.ResetPasswordWithOtpRequest;
import com.slotsync.dto.auth.OtpDtos.VerifyOtpRequest;
import com.slotsync.entity.Department;
import com.slotsync.entity.PasswordResetOtp;
import com.slotsync.entity.PendingRegistration;
import com.slotsync.entity.RefreshToken;
import com.slotsync.entity.Role;
import com.slotsync.entity.User;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.mapper.SlotSyncMapper;
import com.slotsync.notification.EmailService;
import com.slotsync.repository.DepartmentRepository;
import com.slotsync.repository.PasswordResetOtpRepository;
import com.slotsync.repository.PendingRegistrationRepository;
import com.slotsync.repository.RefreshTokenRepository;
import com.slotsync.repository.UserRepository;
import com.slotsync.security.JwtTokenProvider;
import com.slotsync.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PendingRegistrationRepository pendingRegistrationRepository;
    private final PasswordResetOtpRepository passwordResetOtpRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final SlotSyncProperties properties;
    private final AuditLogService auditLogService;
    private final SiteSettingsService siteSettingsService;
    private final SlotSyncMapper mapper;

    public record AuthTokens(AuthResponse response, String rawRefreshToken) {}

    /**
     * Step 1 of OTP Registration: validates details, stores pending registration with
     * SHA-256 hashed 6-digit CSPRNG OTP, and sends verification email via configured provider (Brevo HTTPS or SMTP).
     */
    @Transactional
    public PendingOtpResponse initiateRegistration(RegisterRequest req, String ipAddress) {
        if (!siteSettingsService.isBooleanEnabled("registration_open", true)) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN,
                    "Public registration is currently paused by the site developer.");
        }
        if (!req.password().equals(req.confirmPassword())) {
            throw new BadRequestException("Password and confirm password do not match.");
        }

        Role requestedRole = req.accountType() != null ? req.accountType() : Role.STUDENT;
        if (requestedRole == Role.ADMIN || requestedRole == Role.DEV) {
            throw new BadRequestException("Public registration does not permit ADMIN or DEV role assignment.");
        }

        String normalizedEmail = req.email().trim().toLowerCase();
        String normalizedUniId = req.universityId().trim().toUpperCase();

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "An account with this university email already exists.");
        }
        if (userRepository.existsByUniversityIdIgnoreCase(normalizedUniId)) {
            throw new SlotSyncException(HttpStatus.CONFLICT, "This student/employee ID is already registered.");
        }

        Department department = null;
        if (req.departmentId() != null) {
            department = departmentRepository.findById(req.departmentId())
                    .orElseThrow(() -> new BadRequestException("Selected department does not exist."));
        }

        int expiryMin = Math.max(2, properties.getMail().getOtpExpiryMinutes());
        int cooldownSec = Math.max(15, properties.getMail().getOtpResendCooldownSeconds());
        String otp = generateSixDigitOtp();
        Instant now = Instant.now();

        PendingRegistration pending = pendingRegistrationRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseGet(() -> PendingRegistration.builder().email(normalizedEmail).build());
        pending.setFullName(req.fullName().trim());
        pending.setUniversityId(normalizedUniId);
        pending.setPasswordHash(passwordEncoder.encode(req.password()));
        pending.setRole(requestedRole);
        pending.setDepartment(department);
        pending.setOtpHash(sha256Hex(otp));
        pending.setAttempts(0);
        pending.setMaxAttempts(5);
        pending.setExpiresAt(now.plusSeconds(expiryMin * 60L));
        pending.setResendAvailableAt(now.plusSeconds(cooldownSec));
        pendingRegistrationRepository.save(pending);

        EmailService.MailResult mailResult = emailService.sendRegistrationOtp(
                normalizedEmail, pending.getFullName(), otp, expiryMin);

        auditLogService.recordAnonymous(normalizedEmail, "REGISTRATION_OTP_ISSUED",
                "OTP issued for " + requestedRole + " via " + mailResult.deliveryMode(), ipAddress);

        return new PendingOtpResponse(
                true,
                normalizedEmail,
                expiryMin * 60,
                cooldownSec,
                emailService.isEmailConfigured(),
                mailResult.deliveryMode(),
                mailResult.note()
        );
    }

    /**
     * Step 2 of OTP Registration: constant-time verifies 6-digit OTP, creates verified User,
     * deletes pending record, dispatches welcome email, and issues JWT + HttpOnly refresh cookie.
     */
    @Transactional(noRollbackFor = SlotSyncException.class)
    public AuthTokens verifyRegistrationOtp(VerifyOtpRequest req, String userAgent, String ipAddress) {
        String normalizedEmail = req.email().trim().toLowerCase();
        PendingRegistration pending = pendingRegistrationRepository.findByEmailForUpdate(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("No pending verification found for this email. Please register again."));

        Instant now = Instant.now();
        if (pending.getExpiresAt().isBefore(now)) {
            pendingRegistrationRepository.delete(pending);
            pendingRegistrationRepository.flush();
            throw new SlotSyncException(HttpStatus.GONE, "Your verification code has expired. Please register again.");
        }
        if (pending.getAttempts() >= pending.getMaxAttempts()) {
            pendingRegistrationRepository.delete(pending);
            pendingRegistrationRepository.flush();
            throw new SlotSyncException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many invalid OTP attempts. Please restart registration.");
        }

        byte[] expected = sha256Hex(req.otp().trim()).getBytes(StandardCharsets.UTF_8);
        byte[] supplied = pending.getOtpHash().getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expected, supplied)) {
            pending.setAttempts(pending.getAttempts() + 1);
            int remaining = Math.max(0, pending.getMaxAttempts() - pending.getAttempts());
            if (remaining == 0) {
                pendingRegistrationRepository.delete(pending);
                pendingRegistrationRepository.flush();
                throw new SlotSyncException(HttpStatus.TOO_MANY_REQUESTS,
                        "Too many invalid OTP attempts. Please restart registration.");
            }
            pendingRegistrationRepository.saveAndFlush(pending);
            throw new BadRequestException("Invalid verification code. " + remaining + " attempt(s) remaining.");
        }

        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            pendingRegistrationRepository.delete(pending);
            throw new SlotSyncException(HttpStatus.CONFLICT, "This email is already verified and registered.");
        }
        if (userRepository.existsByUniversityIdIgnoreCase(pending.getUniversityId())) {
            pendingRegistrationRepository.delete(pending);
            throw new SlotSyncException(HttpStatus.CONFLICT, "This student/employee ID is already registered.");
        }

        User user = User.builder()
                .fullName(pending.getFullName())
                .email(pending.getEmail())
                .universityId(pending.getUniversityId())
                .passwordHash(pending.getPasswordHash())
                .role(pending.getRole())
                .department(pending.getDepartment())
                .active(true)
                .emailVerified(true)
                .lastLoginAt(now)
                .build();
        user = userRepository.save(user);
        pendingRegistrationRepository.delete(pending);

        emailService.sendWelcomeEmail(user.getEmail(), user.getFullName(), user.getRole().name());

        auditLogService.record(user, "USER_REGISTERED_OTP_VERIFIED", "USER", String.valueOf(user.getId()),
                "Email verified via OTP and registered as " + user.getRole().name(), ipAddress);

        return issueTokens(user, UUID.randomUUID().toString(), userAgent, ipAddress);
    }

    @Transactional
    public PendingOtpResponse resendRegistrationOtp(String email, String ipAddress) {
        String normalizedEmail = email.trim().toLowerCase();
        PendingRegistration pending = pendingRegistrationRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new BadRequestException("No pending registration found for this email."));

        Instant now = Instant.now();
        if (pending.getResendAvailableAt().isAfter(now)) {
            long wait = Math.max(1, pending.getResendAvailableAt().getEpochSecond() - now.getEpochSecond());
            throw new SlotSyncException(HttpStatus.TOO_MANY_REQUESTS,
                    "Please wait " + wait + " seconds before requesting another OTP.");
        }

        int expiryMin = Math.max(2, properties.getMail().getOtpExpiryMinutes());
        int cooldownSec = Math.max(15, properties.getMail().getOtpResendCooldownSeconds());
        String otp = generateSixDigitOtp();

        pending.setOtpHash(sha256Hex(otp));
        pending.setAttempts(0);
        pending.setExpiresAt(now.plusSeconds(expiryMin * 60L));
        pending.setResendAvailableAt(now.plusSeconds(cooldownSec));
        pendingRegistrationRepository.save(pending);

        EmailService.MailResult mailResult = emailService.sendRegistrationOtp(
                normalizedEmail, pending.getFullName(), otp, expiryMin);

        auditLogService.recordAnonymous(normalizedEmail, "REGISTRATION_OTP_RESENT",
                "Resent via " + mailResult.deliveryMode(), ipAddress);

        return new PendingOtpResponse(
                true, normalizedEmail, expiryMin * 60, cooldownSec,
                emailService.isEmailConfigured(), mailResult.deliveryMode(), mailResult.note()
        );
    }

    @Transactional
    public String requestPasswordReset(ForgotPasswordRequest req, String ipAddress) {
        String email = req.email().trim().toLowerCase();
        int expiryMin = Math.max(2, properties.getMail().getOtpExpiryMinutes());
        int cooldownSec = Math.max(15, properties.getMail().getOtpResendCooldownSeconds());
        Instant now = Instant.now();
        userRepository.findByEmailIgnoreCase(email).ifPresent(user -> {
            // Non-enumerating per-email cooldown (60s) & daily cap (5/24h)
            long dailyCount = passwordResetOtpRepository.countByEmailIgnoreCaseAndCreatedAtAfter(
                    email, now.minusSeconds(86_400));
            boolean inCooldown = passwordResetOtpRepository.findTopByEmailIgnoreCaseOrderByCreatedAtDesc(email)
                    .map(latest -> latest.getCreatedAt().isAfter(now.minusSeconds(cooldownSec)))
                    .orElse(false);
            if (dailyCount >= 5 || inCooldown) {
                log.info("Skipped password reset OTP issue due to cooldown/daily cap for {}", email);
                return;
            }
            String otp = generateSixDigitOtp();
            passwordResetOtpRepository.save(PasswordResetOtp.builder()
                    .email(email)
                    .otpHash(sha256Hex(otp))
                    .attempts(0)
                    .maxAttempts(5)
                    .used(false)
                    .expiresAt(now.plusSeconds(expiryMin * 60L))
                    .build());
            emailService.sendPasswordResetOtp(email, otp, expiryMin);
        });
        auditLogService.recordAnonymous(email, "PASSWORD_RESET_OTP_REQUESTED",
                "Non-enumerating OTP reset request processed.", ipAddress);
        return emailService.isEmailConfigured()
                ? "If an account matches that email, a 6-digit reset OTP has been sent to your inbox."
                : "Email delivery is temporarily unavailable. Please try again later or contact campus support.";
    }

    @Transactional(noRollbackFor = SlotSyncException.class)
    public void resetPasswordWithOtp(ResetPasswordWithOtpRequest req, String ipAddress) {
        String email = req.email().trim().toLowerCase();
        PasswordResetOtp record = passwordResetOtpRepository.findActiveByEmailForUpdate(email).stream()
                .findFirst()
                .orElseThrow(() -> new BadRequestException("Invalid or expired reset code."));

        Instant now = Instant.now();
        if (record.getExpiresAt().isBefore(now) || record.getAttempts() >= record.getMaxAttempts()) {
            record.setUsed(true);
            passwordResetOtpRepository.saveAndFlush(record);
            throw new SlotSyncException(HttpStatus.GONE, "This reset code has expired. Please request a new one.");
        }

        byte[] expected = sha256Hex(req.otp().trim()).getBytes(StandardCharsets.UTF_8);
        byte[] supplied = record.getOtpHash().getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(expected, supplied)) {
            record.setAttempts(record.getAttempts() + 1);
            int remaining = Math.max(0, record.getMaxAttempts() - record.getAttempts());
            if (remaining == 0) {
                record.setUsed(true);
                passwordResetOtpRepository.saveAndFlush(record);
                throw new SlotSyncException(HttpStatus.TOO_MANY_REQUESTS,
                        "Too many invalid reset attempts. Please request a new code.");
            }
            passwordResetOtpRepository.saveAndFlush(record);
            throw new BadRequestException("Invalid reset code. " + remaining + " attempt(s) remaining.");
        }

        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("Account not found."));
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);

        record.setUsed(true);
        passwordResetOtpRepository.save(record);
        refreshTokenRepository.revokeAllForUser(user.getId(), now);

        auditLogService.record(user, "PASSWORD_RESET_COMPLETED", "USER", String.valueOf(user.getId()),
                "Password reset via email OTP and all refresh tokens revoked.", ipAddress);
    }

    private String generateSixDigitOtp() {
        return String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
    }

    @Transactional
    public AuthTokens login(LoginRequest req, String userAgent, String ipAddress) {
        String normalizedEmail = req.email().trim().toLowerCase();
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedEmail, req.password())
        );

        UserPrincipal principal = (UserPrincipal) authentication.getPrincipal();
        User user = userRepository.findWithDepartmentById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Account not found."));
        user.setLastLoginAt(Instant.now());
        userRepository.save(user);

        auditLogService.record(user, "USER_LOGIN", "USER", String.valueOf(user.getId()),
                "Successful login", ipAddress);

        return issueTokens(user, UUID.randomUUID().toString(), userAgent, ipAddress);
    }

    @Transactional(noRollbackFor = SlotSyncException.class)
    public AuthTokens refresh(String rawRefreshToken, String userAgent, String ipAddress) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED, "Refresh token is missing.");
        }

        String tokenHash = sha256Hex(rawRefreshToken);
        RefreshToken stored = refreshTokenRepository.findByTokenHashForUpdate(tokenHash)
                .orElseThrow(() -> new SlotSyncException(HttpStatus.UNAUTHORIZED, "Invalid refresh token."));

        Instant now = Instant.now();

        // Reuse detection with 10-second dual-tab grace window on genuinely rotated tokens.
        // Beyond the grace window (or on explicitly revoked tokens without replacement), revoke the
        // entire token family and commit the revocation (via noRollbackFor = SlotSyncException.class).
        if (stored.isRevoked()) {
            boolean withinGrace = stored.getReplacedByHash() != null
                    && stored.getRevokedAt() != null
                    && stored.getRevokedAt().isAfter(now.minusSeconds(10));
            if (withinGrace) {
                throw new SlotSyncException(HttpStatus.CONFLICT,
                        "Session refresh already in progress. Please retry.",
                        java.util.Map.of("code", "SESSION_REFRESH_IN_PROGRESS"));
            }
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), now);
            auditLogService.record(stored.getUser(), "REFRESH_TOKEN_REUSE_DETECTED", "AUTH",
                    String.valueOf(stored.getUser().getId()),
                    "Revoked token family " + stored.getFamilyId(), ipAddress);
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Session invalidated for security reasons. Please sign in again.",
                    java.util.Map.of("code", "SESSION_REVOKED"));
        }

        Instant absExpiry = stored.getAbsoluteExpiresAt() != null ? stored.getAbsoluteExpiresAt() : stored.getExpiresAt();
        if (!absExpiry.isAfter(now)) {
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), now);
            auditLogService.record(stored.getUser(), "SESSION_ABSOLUTE_EXPIRED", "AUTH",
                    String.valueOf(stored.getUser().getId()),
                    "Reached max session duration; revoked family " + stored.getFamilyId(), ipAddress);
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Your session reached its maximum duration and expired. Please sign in again.",
                    java.util.Map.of("code", "SESSION_ABSOLUTE_EXPIRED"));
        }

        Instant lastActive = stored.getLastActivityAt() != null ? stored.getLastActivityAt() : stored.getCreatedAt();
        long idleMs = Math.max(60_000L, properties.getJwt().getIdleTimeoutMs());
        if (lastActive != null && lastActive.plusMillis(idleMs).isBefore(now)) {
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), now);
            auditLogService.record(stored.getUser(), "SESSION_IDLE_EXPIRED", "AUTH",
                    String.valueOf(stored.getUser().getId()),
                    "Expired due to inactivity; revoked family " + stored.getFamilyId(), ipAddress);
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Your session expired due to inactivity. Please sign in again.",
                    java.util.Map.of("code", "SESSION_IDLE_EXPIRED"));
        }

        if (!stored.getExpiresAt().isAfter(now)) {
            stored.setRevoked(true);
            stored.setRevokedAt(now);
            refreshTokenRepository.saveAndFlush(stored);
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Session expired. Please sign in again.",
                    java.util.Map.of("code", "SESSION_EXPIRED"));
        }

        User user = stored.getUser();
        if (!user.isActive()) {
            refreshTokenRepository.revokeAllForUser(user.getId(), now);
            throw new SlotSyncException(HttpStatus.FORBIDDEN,
                    "Your account has been deactivated. Contact campus administration.",
                    java.util.Map.of("code", "ACCOUNT_DEACTIVATED"));
        }

        // Rotate token atomically while preserving the original absolute session deadline
        String newRawToken = generateOpaqueToken();
        String newHash = sha256Hex(newRawToken);

        stored.setRevoked(true);
        stored.setRevokedAt(now);
        stored.setReplacedByHash(newHash);
        refreshTokenRepository.saveAndFlush(stored);

        long absTimeoutMs = Math.max(idleMs, properties.getJwt().getAbsoluteTimeoutMs());
        RefreshToken replacement = RefreshToken.builder()
                .user(user)
                .tokenHash(newHash)
                .familyId(stored.getFamilyId())
                .expiresAt(absExpiry)
                .lastActivityAt(now)
                .absoluteExpiresAt(absExpiry)
                .revoked(false)
                .userAgent(truncate(userAgent, 250))
                .ipAddress(ipAddress)
                .build();
        refreshTokenRepository.save(replacement);

        UserPrincipal principal = new UserPrincipal(user);
        String accessToken = jwtTokenProvider.generateAccessToken(principal);
        AuthResponse response = new AuthResponse(
                accessToken,
                "Bearer",
                jwtTokenProvider.getAccessExpirationSeconds(),
                mapper.toUserDto(user),
                idleMs / 1000L,
                absTimeoutMs / 1000L,
                absExpiry
        );
        return new AuthTokens(response, newRawToken);
    }

    /**
     * Lightweight activity heartbeat extending server-side last_activity_at without rotating cookie.
     * Strictly rejects idle-expired, absolute-expired, revoked, or mismatched sessions.
     */
    @Transactional(noRollbackFor = SlotSyncException.class)
    public java.util.Map<String, Object> recordHeartbeat(String rawRefreshToken, Long userId, String ipAddress) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Session missing. Please sign in again.",
                    java.util.Map.of("code", "SESSION_EXPIRED"));
        }
        String tokenHash = sha256Hex(rawRefreshToken);
        RefreshToken stored = refreshTokenRepository.findByTokenHashForUpdate(tokenHash)
                .orElseThrow(() -> new SlotSyncException(HttpStatus.UNAUTHORIZED,
                        "Session expired. Please sign in again.",
                        java.util.Map.of("code", "SESSION_EXPIRED")));
        if (!stored.getUser().getId().equals(userId) || stored.isRevoked()) {
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Session is no longer valid. Please sign in again.",
                    java.util.Map.of("code", "SESSION_REVOKED"));
        }
        Instant now = Instant.now();
        Instant absExpiry = stored.getAbsoluteExpiresAt() != null ? stored.getAbsoluteExpiresAt() : stored.getExpiresAt();
        if (!absExpiry.isAfter(now)) {
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), now);
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Your session reached its maximum duration and expired. Please sign in again.",
                    java.util.Map.of("code", "SESSION_ABSOLUTE_EXPIRED"));
        }
        long idleMs = Math.max(60_000L, properties.getJwt().getIdleTimeoutMs());
        Instant lastActive = stored.getLastActivityAt() != null ? stored.getLastActivityAt() : stored.getCreatedAt();
        if (lastActive != null && lastActive.plusMillis(idleMs).isBefore(now)) {
            refreshTokenRepository.revokeFamily(stored.getFamilyId(), now);
            throw new SlotSyncException(HttpStatus.UNAUTHORIZED,
                    "Your session expired due to inactivity. Please sign in again.",
                    java.util.Map.of("code", "SESSION_IDLE_EXPIRED"));
        }
        stored.setLastActivityAt(now);
        refreshTokenRepository.saveAndFlush(stored);
        return java.util.Map.of(
                "idleTimeoutSeconds", idleMs / 1000L,
                "absoluteExpiresAt", absExpiry.toString(),
                "lastActivityAt", now.toString()
        );
    }

    @Transactional
    public void logout(String rawRefreshToken, User actor, String ipAddress) {
        if (rawRefreshToken != null && !rawRefreshToken.isBlank()) {
            String tokenHash = sha256Hex(rawRefreshToken);
            refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
                refreshTokenRepository.revokeFamily(token.getFamilyId(), Instant.now());
            });
        }
        if (actor != null) {
            auditLogService.record(actor, "USER_LOGOUT", "USER", String.valueOf(actor.getId()),
                    "Signed out and revoked refresh token family", ipAddress);
        }
    }

    @Transactional(readOnly = true)
    public UserDto getCurrentUserProfile(Long userId) {
        User user = userRepository.findWithDepartmentById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        return mapper.toUserDto(user);
    }

    @Transactional
    public UserDto updateProfile(Long userId, UpdateProfileRequest req, String ipAddress) {
        User user = userRepository.findWithDepartmentById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found."));
        user.setFullName(req.fullName().trim());
        user.setPhone(req.phone() != null ? req.phone().trim() : null);
        user.setBio(req.bio() != null ? req.bio().trim() : null);
        if (req.departmentId() != null) {
            Department dept = departmentRepository.findById(req.departmentId())
                    .orElseThrow(() -> new BadRequestException("Selected department does not exist."));
            user.setDepartment(dept);
        }
        user = userRepository.save(user);
        auditLogService.record(user, "PROFILE_UPDATED", "USER", String.valueOf(user.getId()),
                "Updated personal profile details", ipAddress);
        return mapper.toUserDto(user);
    }

    private AuthTokens issueTokens(User user, String familyId, String userAgent, String ipAddress) {
        String rawRefresh = generateOpaqueToken();
        Instant now = Instant.now();
        long idleMs = Math.max(60_000L, properties.getJwt().getIdleTimeoutMs());
        long absTimeoutMs = Math.max(idleMs, properties.getJwt().getAbsoluteTimeoutMs());
        Instant absExpiry = now.plusMillis(absTimeoutMs);

        RefreshToken refreshEntity = RefreshToken.builder()
                .user(user)
                .tokenHash(sha256Hex(rawRefresh))
                .familyId(familyId)
                .expiresAt(absExpiry)
                .lastActivityAt(now)
                .absoluteExpiresAt(absExpiry)
                .revoked(false)
                .userAgent(truncate(userAgent, 250))
                .ipAddress(ipAddress)
                .build();
        refreshTokenRepository.save(refreshEntity);

        UserPrincipal principal = new UserPrincipal(user);
        String accessToken = jwtTokenProvider.generateAccessToken(principal);
        AuthResponse response = new AuthResponse(
                accessToken,
                "Bearer",
                jwtTokenProvider.getAccessExpirationSeconds(),
                mapper.toUserDto(user),
                idleMs / 1000L,
                absTimeoutMs / 1000L,
                absExpiry
        );
        return new AuthTokens(response, rawRefresh);
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }
}

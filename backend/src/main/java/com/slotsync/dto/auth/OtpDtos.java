package com.slotsync.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class OtpDtos {
    private OtpDtos() {}

    public record PendingOtpResponse(
            boolean verificationRequired,
            String email,
            int expiresInSeconds,
            int resendCooldownSeconds,
            boolean smtpConfigured,
            String deliveryMode,
            String deliveryMessage
    ) {}

    public record VerifyOtpRequest(
            @NotBlank @Email String email,
            @NotBlank @Pattern(regexp = "^\\d{6}$", message = "Enter the 6-digit verification code.") String otp
    ) {}

    public record ResendOtpRequest(
            @NotBlank @Email String email
    ) {}

    public record ResetPasswordWithOtpRequest(
            @NotBlank @Email String email,
            @NotBlank @Pattern(regexp = "^\\d{6}$", message = "Enter the 6-digit reset code.") String otp,
            @NotBlank
            @Size(min = 8, max = 72)
            @Pattern(
                    regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$",
                    message = "Password must include uppercase, lowercase, number, and special character."
            )
            String newPassword
    ) {}
}

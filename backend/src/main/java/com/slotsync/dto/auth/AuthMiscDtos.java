package com.slotsync.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthMiscDtos {
    private AuthMiscDtos() {}

    public record ForgotPasswordRequest(
            @NotBlank(message = "Email is required.")
            @Email(message = "Enter a valid email address.")
            String email
    ) {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Full name is required.")
            @Size(min = 2, max = 120)
            String fullName,
            @Size(max = 30)
            String phone,
            @Size(max = 500)
            String bio,
            Long departmentId
    ) {}
}

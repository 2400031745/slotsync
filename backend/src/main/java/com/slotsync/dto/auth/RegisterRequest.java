package com.slotsync.dto.auth;

import com.slotsync.entity.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Full name is required.")
        @Size(min = 2, max = 120, message = "Full name must be between 2 and 120 characters.")
        String fullName,

        @NotBlank(message = "University email is required.")
        @Email(message = "Please enter a valid email address.")
        @Size(max = 160)
        String email,

        @NotBlank(message = "Student or Employee ID is required.")
        @Size(min = 3, max = 60, message = "ID must be between 3 and 60 characters.")
        String universityId,

        Long departmentId,

        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 72, message = "Password must be at least 8 characters.")
        @Pattern(
                regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$",
                message = "Password must include uppercase, lowercase, number, and special character."
        )
        String password,

        @NotBlank(message = "Please confirm your password.")
        String confirmPassword,

        Role accountType
) {}

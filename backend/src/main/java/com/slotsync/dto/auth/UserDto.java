package com.slotsync.dto.auth;

import com.slotsync.entity.Role;

import java.time.Instant;

public record UserDto(
        Long id,
        String fullName,
        String email,
        String universityId,
        Role role,
        Long departmentId,
        String departmentCode,
        String departmentName,
        boolean active,
        String phone,
        String bio,
        Instant lastLoginAt,
        Instant createdAt
) {}

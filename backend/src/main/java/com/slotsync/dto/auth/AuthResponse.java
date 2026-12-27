package com.slotsync.dto.auth;

import java.time.Instant;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        UserDto user,
        long idleTimeoutSeconds,
        long absoluteTimeoutSeconds,
        Instant absoluteExpiresAt
) {
    public AuthResponse(String accessToken, String tokenType, long expiresInSeconds, UserDto user) {
        this(accessToken, tokenType, expiresInSeconds, user, 900L, 28800L, null);
    }
}

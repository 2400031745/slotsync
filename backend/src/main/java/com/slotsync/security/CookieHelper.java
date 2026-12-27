package com.slotsync.security;

import com.slotsync.config.SlotSyncProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class CookieHelper {

    private final SlotSyncProperties properties;

    public ResponseCookie buildRefreshCookie(String rawToken) {
        long maxAgeMs = Math.min(
                properties.getJwt().getRefreshExpirationMs(),
                properties.getJwt().getAbsoluteTimeoutMs()
        );
        return ResponseCookie.from(properties.getCookie().getName(), rawToken)
                .httpOnly(true)
                .secure(properties.getCookie().isSecure())
                .sameSite(properties.getCookie().getSameSite())
                .path(properties.getCookie().getPath())
                .maxAge(Duration.ofMillis(Math.max(60_000L, maxAgeMs)))
                .build();
    }

    public ResponseCookie clearRefreshCookie() {
        return ResponseCookie.from(properties.getCookie().getName(), "")
                .httpOnly(true)
                .secure(properties.getCookie().isSecure())
                .sameSite(properties.getCookie().getSameSite())
                .path(properties.getCookie().getPath())
                .maxAge(Duration.ZERO)
                .build();
    }

    public Optional<String> readRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        String cookieName = properties.getCookie().getName();
        return Arrays.stream(cookies)
                .filter(c -> cookieName.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank())
                .map(Cookie::getValue)
                .findFirst();
    }
}

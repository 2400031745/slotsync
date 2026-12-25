package com.slotsync.security;

import com.slotsync.config.SlotSyncProperties;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Date;

@Component
@RequiredArgsConstructor
@Slf4j
public class JwtTokenProvider {

    private final SlotSyncProperties properties;
    private SecretKey signingKey;

    @PostConstruct
    void init() {
        String rawSecret = properties.getJwt().getSecret();
        if (rawSecret == null || rawSecret.isBlank()) {
            if (properties.getJwt().isAllowEphemeralDevSecret()) {
                byte[] randomBytes = new byte[48];
                new SecureRandom().nextBytes(randomBytes);
                this.signingKey = Keys.hmacShaKeyFor(randomBytes);
                log.warn("JWT_SECRET is unset; generated an ephemeral in-memory dev key. Set JWT_SECRET for persistent sessions across restarts.");
                return;
            }
            throw new IllegalStateException("JWT_SECRET must be configured with at least 32 characters in non-dev environments.");
        }
        byte[] keyBytes = rawSecret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException("JWT_SECRET must be at least 32 bytes (256 bits) long for HS256.");
        }
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateAccessToken(UserPrincipal principal) {
        Instant now = Instant.now();
        Instant expiry = now.plusMillis(properties.getJwt().getAccessExpirationMs());

        return Jwts.builder()
                .issuer(properties.getJwt().getIssuer())
                .subject(String.valueOf(principal.getId()))
                .claim("email", principal.getEmail())
                .claim("role", principal.getRole().name())
                .claim("name", principal.getFullName())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiry))
                .signWith(signingKey)
                .compact();
    }

    public long getAccessExpirationSeconds() {
        return properties.getJwt().getAccessExpirationMs() / 1000L;
    }

    public boolean validateToken(String token) {
        try {
            parseClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    public Long extractUserId(String token) {
        return Long.parseLong(parseClaims(token).getSubject());
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .requireIssuer(properties.getJwt().getIssuer())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}

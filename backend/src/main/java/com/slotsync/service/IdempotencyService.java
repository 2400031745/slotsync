package com.slotsync.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.entity.IdempotencyKey;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.repository.IdempotencyKeyRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.Optional;

/**
 * Durable DB-backed idempotency helper for mutation endpoints
 * (booking creation, waiting-list offer acceptance).
 *
 * Contract:
 *   - Blank/null key: idempotency disabled for the request (backward-compatible).
 *   - Existing key + matching user/operation/payload hash -> returns saved response.
 *   - Existing key + different payload hash / user / operation -> 409 Conflict.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class IdempotencyService {

    private static final int MAX_KEY_LENGTH = 120;
    private static final int TTL_HOURS = 24;

    private final IdempotencyKeyRepository repository;
    private final ObjectMapper objectMapper;

    public record CachedResponse(int httpStatus, String responseJson) {}

    public String normalizeKey(String rawKey) {
        if (rawKey == null || rawKey.isBlank()) {
            return null;
        }
        String trimmed = rawKey.trim();
        if (trimmed.length() > MAX_KEY_LENGTH) {
            throw new SlotSyncException(HttpStatus.BAD_REQUEST,
                    "Idempotency-Key header must not exceed " + MAX_KEY_LENGTH + " characters.");
        }
        return trimmed;
    }

    public String hashPayload(Object payload) {
        try {
            String canonical = objectMapper.writeValueAsString(payload);
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to hash idempotency payload.", ex);
        }
    }

    @Transactional(readOnly = true)
    public Optional<CachedResponse> lookup(String key, Long userId, String operation, String requestHash) {
        if (key == null) {
            return Optional.empty();
        }
        Optional<IdempotencyKey> existing = repository.findById(key);
        if (existing.isEmpty()) {
            return Optional.empty();
        }
        IdempotencyKey record = existing.get();
        if (record.getExpiresAt().isBefore(Instant.now())) {
            return Optional.empty();
        }
        if (!record.getUserId().equals(userId)
                || !record.getOperation().equals(operation)
                || !record.getRequestHash().equals(requestHash)) {
            throw new SlotSyncException(HttpStatus.CONFLICT,
                    "Idempotency-Key was already used with a different request payload.");
        }
        return Optional.of(new CachedResponse(record.getHttpStatus(), record.getResponseJson()));
    }

    @Transactional
    public void store(String key, Long userId, String operation, String requestHash, int httpStatus, Object body) {
        if (key == null) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(body);
            Instant now = Instant.now();
            // Overwrite only if previously expired row existed under the same key
            repository.findById(key).ifPresent(old -> {
                if (old.getExpiresAt().isBefore(now)) {
                    repository.delete(old);
                    repository.flush();
                } else {
                    throw new SlotSyncException(HttpStatus.CONFLICT,
                            "Idempotency-Key was already used for another concurrent request.");
                }
            });
            repository.save(IdempotencyKey.builder()
                    .key(key)
                    .userId(userId)
                    .operation(operation)
                    .requestHash(requestHash)
                    .responseJson(json)
                    .httpStatus(httpStatus)
                    .createdAt(now)
                    .expiresAt(now.plus(TTL_HOURS, ChronoUnit.HOURS))
                    .build());
        } catch (SlotSyncException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to persist idempotency response.", ex);
        }
    }

    public <T> T deserialize(String json, Class<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to deserialize cached idempotency response.", ex);
        }
    }

    @Transactional
    public int deleteExpired() {
        return repository.deleteExpired(Instant.now());
    }
}

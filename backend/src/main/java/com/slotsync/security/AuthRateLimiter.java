package com.slotsync.security;

import com.slotsync.config.SlotSyncProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe sliding-window rate limiter keyed by client IP + endpoint category.
 */
@Component
@RequiredArgsConstructor
public class AuthRateLimiter {

    private final SlotSyncProperties properties;
    private final Map<String, Deque<Long>> attemptsByKey = new ConcurrentHashMap<>();

    public boolean allow(String key) {
        int maxAttempts = Math.max(1, properties.getSecurity().getAuthRateLimitMaxAttempts());
        long windowMs = Math.max(1, properties.getSecurity().getAuthRateLimitWindowSeconds()) * 1000L;
        long now = Instant.now().toEpochMilli();
        long cutoff = now - windowMs;

        Deque<Long> deque = attemptsByKey.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (deque) {
            while (!deque.isEmpty() && deque.peekFirst() < cutoff) {
                deque.pollFirst();
            }
            if (deque.size() >= maxAttempts) {
                return false;
            }
            deque.addLast(now);
            return true;
        }
    }

    public int getWindowSeconds() {
        return Math.max(1, properties.getSecurity().getAuthRateLimitWindowSeconds());
    }

    public void reset(String key) {
        attemptsByKey.remove(key);
    }
}

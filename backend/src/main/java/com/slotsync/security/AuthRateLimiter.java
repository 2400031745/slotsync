package com.slotsync.security;

import com.slotsync.config.SlotSyncProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Thread-safe sliding-window rate limiter keyed by client IP / email + endpoint category,
 * with periodic stale-key eviction so memory stays bounded.
 */
@Component
@RequiredArgsConstructor
public class AuthRateLimiter {

    private static final int PRUNE_EVERY_CALLS = 128;

    private final SlotSyncProperties properties;
    private final Map<String, Deque<Long>> attemptsByKey = new ConcurrentHashMap<>();
    private final AtomicLong callCount = new AtomicLong();

    public boolean allow(String key) {
        int maxAttempts = Math.max(1, properties.getSecurity().getAuthRateLimitMaxAttempts());
        long windowMs = Math.max(1, properties.getSecurity().getAuthRateLimitWindowSeconds()) * 1000L;
        long now = Instant.now().toEpochMilli();
        long cutoff = now - windowMs;

        if (callCount.incrementAndGet() % PRUNE_EVERY_CALLS == 0) {
            pruneStale(cutoff);
        }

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

    public int size() {
        return attemptsByKey.size();
    }

    public void pruneStale(long cutoffMs) {
        Iterator<Map.Entry<String, Deque<Long>>> it = attemptsByKey.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Deque<Long>> entry = it.next();
            Deque<Long> deque = entry.getValue();
            synchronized (deque) {
                while (!deque.isEmpty() && deque.peekFirst() < cutoffMs) {
                    deque.pollFirst();
                }
                if (deque.isEmpty()) {
                    it.remove();
                }
            }
        }
    }
}

package com.slotsync.service;

import com.slotsync.entity.SchedulerLock;
import com.slotsync.repository.SchedulerLockRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.lang.management.ManagementFactory;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Multi-replica safe DB lease claiming for scheduled background jobs.
 * Uses REQUIRES_NEW transactions so lease acquisition and release are immediately
 * visible across all running backend containers sharing the MySQL database.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SchedulerLockService {

    private static final String INSTANCE_ID = resolveInstanceId();

    private final SchedulerLockRepository lockRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean tryClaim(String jobName, Duration leaseDuration) {
        Instant now = Instant.now();
        Instant lockedUntil = now.plus(leaseDuration);
        int updated = lockRepository.tryClaimLease(jobName, INSTANCE_ID, now, lockedUntil);
        return updated == 1;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void release(String jobName, String status, String message) {
        String safeMsg = message != null && message.length() > 250 ? message.substring(0, 250) : message;
        lockRepository.releaseLease(jobName, INSTANCE_ID, Instant.now(), status, safeMsg);
    }

    @Transactional(readOnly = true)
    public List<SchedulerLock> findAll() {
        return lockRepository.findAll();
    }

    public String getInstanceId() {
        return INSTANCE_ID;
    }

    private static String resolveInstanceId() {
        String host = System.getenv("RAILWAY_REPLICA_ID");
        if (host == null || host.isBlank()) {
            host = System.getenv("HOSTNAME");
        }
        if (host == null || host.isBlank()) {
            host = ManagementFactory.getRuntimeMXBean().getName();
        }
        String id = host + "-" + UUID.randomUUID().toString().substring(0, 8);
        return id.length() > 115 ? id.substring(0, 115) : id;
    }
}

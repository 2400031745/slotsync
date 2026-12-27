package com.slotsync.repository;

import com.slotsync.entity.SchedulerLock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;

public interface SchedulerLockRepository extends JpaRepository<SchedulerLock, String> {

    @Modifying
    @Query("""
        UPDATE SchedulerLock s
        SET s.lockedUntil = :lockedUntil, s.lockedBy = :lockedBy
        WHERE s.jobName = :jobName
          AND (s.lockedUntil IS NULL OR s.lockedUntil < :now)
    """)
    int tryClaimLease(
            @Param("jobName") String jobName,
            @Param("lockedBy") String lockedBy,
            @Param("now") Instant now,
            @Param("lockedUntil") Instant lockedUntil
    );

    @Modifying
    @Query("""
        UPDATE SchedulerLock s
        SET s.lockedUntil = NULL,
            s.lockedBy = NULL,
            s.lastRunAt = :finishedAt,
            s.lastStatus = :status,
            s.lastMessage = :message
        WHERE s.jobName = :jobName AND s.lockedBy = :lockedBy
    """)
    int releaseLease(
            @Param("jobName") String jobName,
            @Param("lockedBy") String lockedBy,
            @Param("finishedAt") Instant finishedAt,
            @Param("status") String status,
            @Param("message") String message
    );
}

package com.slotsync.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "scheduler_locks")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SchedulerLock {

    @Id
    @Column(name = "job_name", length = 80)
    private String jobName;

    @Column(name = "locked_until")
    private Instant lockedUntil;

    @Column(name = "locked_by", length = 120)
    private String lockedBy;

    @Column(name = "last_run_at")
    private Instant lastRunAt;

    @Column(name = "last_status", length = 40)
    private String lastStatus;

    @Column(name = "last_message", length = 255)
    private String lastMessage;
}

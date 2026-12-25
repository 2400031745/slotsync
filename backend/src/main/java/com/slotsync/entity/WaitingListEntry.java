package com.slotsync.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Entity
@Table(name = "waiting_list")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WaitingListEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "resource_id", nullable = false)
    private Resource resource;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "requested_date", nullable = false)
    private LocalDate requestedDate;

    @Column(name = "requested_start_time", nullable = false)
    private LocalTime requestedStartTime;

    @Column(name = "requested_end_time", nullable = false)
    private LocalTime requestedEndTime;

    @Column(name = "start_date_time", nullable = false)
    private LocalDateTime startDateTime;

    @Column(name = "end_date_time", nullable = false)
    private LocalDateTime endDateTime;

    @Column(name = "seats_requested", nullable = false)
    @Builder.Default
    private int seatsRequested = 1;

    @Column(nullable = false, length = 500)
    private String purpose;

    @Enumerated(EnumType.STRING)
    @Column(name = "urgency_level", nullable = false, length = 20)
    @Builder.Default
    private UrgencyLevel urgencyLevel = UrgencyLevel.NORMAL;

    @Column(name = "previous_failed_attempts", nullable = false)
    @Builder.Default
    private int previousFailedAttempts = 0;

    @Column(name = "fairness_adjustment_score", nullable = false)
    @Builder.Default
    private double fairnessAdjustmentScore = 100.0;

    @Column(name = "priority_score", nullable = false)
    @Builder.Default
    private double priorityScore = 0.0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private WaitingListStatus status = WaitingListStatus.WAITING;

    @Column(name = "offer_expires_at")
    private Instant offerExpiresAt;

    @Column(name = "offer_notified_at")
    private Instant offerNotifiedAt;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "accepted_booking_id")
    private Booking acceptedBooking;

    @Column(name = "active_key", unique = true, length = 180)
    private String activeKey;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public static String buildActiveKey(Long userId, Long resourceId, LocalDateTime start, LocalDateTime end) {
        return userId + ":" + resourceId + ":" + start + ":" + end;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }
}

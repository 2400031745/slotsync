package com.slotsync.scheduler;

import com.slotsync.entity.Booking;
import com.slotsync.entity.BookingStatus;
import com.slotsync.entity.NotificationType;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.BookingRepository;
import com.slotsync.service.IdempotencyService;
import com.slotsync.service.SchedulerLockService;
import com.slotsync.service.SiteSettingsService;
import com.slotsync.service.WaitingListService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Multi-replica safe, idempotent background jobs guarded by DB leases (`scheduler_locks`):
 *   1. Waiting-list offer expiration & queue advancement.
 *   2. Upcoming booking reminders (24-hour + configurable short-lead reminder, default 30 min).
 *   3. Booking lifecycle transitions (COMPLETED & NO_SHOW) using row locks to prevent check-in races.
 *   4. Expired idempotency-key cleanup.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class SlotSyncSchedulers {

    public static final String JOB_WAITLIST_EXPIRY = "WAITLIST_EXPIRY";
    public static final String JOB_BOOKING_REMINDERS = "BOOKING_REMINDERS";
    public static final String JOB_BOOKING_LIFECYCLE = "BOOKING_LIFECYCLE";
    public static final String JOB_IDEMPOTENCY_CLEANUP = "IDEMPOTENCY_CLEANUP";

    private final WaitingListService waitingListService;
    private final BookingRepository bookingRepository;
    private final NotificationService notificationService;
    private final SiteSettingsService siteSettingsService;
    private final SchedulerLockService schedulerLockService;
    private final IdempotencyService idempotencyService;
    private final Clock campusClock;

    @Scheduled(fixedDelayString = "${slotsync.waitlist.expiry-poll-interval-ms:60000}", initialDelay = 15000)
    public void processExpiredWaitlistOffers() {
        if (!schedulerLockService.tryClaim(JOB_WAITLIST_EXPIRY, Duration.ofSeconds(50))) {
            return;
        }
        try {
            int expired = waitingListService.expireOverdueOffers();
            if (expired > 0) {
                log.info("Expired {} overdue waiting-list offers and advanced queues.", expired);
            }
            schedulerLockService.release(JOB_WAITLIST_EXPIRY, "OK", "expired=" + expired);
        } catch (Exception ex) {
            log.warn("Waiting-list expiry job error: {}", ex.getMessage());
            schedulerLockService.release(JOB_WAITLIST_EXPIRY, "ERROR", ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${slotsync.booking.reminder-poll-interval-ms:60000}", initialDelay = 20000)
    public void sendUpcomingBookingReminders() {
        if (!schedulerLockService.tryClaim(JOB_BOOKING_REMINDERS, Duration.ofSeconds(50))) {
            return;
        }
        try {
            int count = runRemindersTransaction();
            schedulerLockService.release(JOB_BOOKING_REMINDERS, "OK", "sent=" + count);
        } catch (Exception ex) {
            log.warn("Booking reminder job error: {}", ex.getMessage());
            schedulerLockService.release(JOB_BOOKING_REMINDERS, "ERROR", ex.getMessage());
        }
    }

    @Transactional
    protected int runRemindersTransaction() {
        LocalDateTime now = LocalDateTime.now(campusClock);
        int sent = 0;

        // 1. Short-lead reminder (default 30 min before start, configurable in site_settings)
        int leadMinutes = siteSettingsService.getReminderLeadMinutes();
        LocalDateTime shortEnd = now.plusMinutes(leadMinutes);
        List<Booking> shortDue = bookingRepository.findPendingReminders(
                List.of(BookingStatus.CONFIRMED), now, shortEnd);
        for (Booking booking : shortDue) {
            notificationService.sendIdempotent(
                    booking.getUser(),
                    NotificationType.BOOKING_REMINDER,
                    "Starting Soon: " + booking.getResource().getName(),
                    "Reminder: Booking " + booking.getBookingReference() + " begins at "
                            + booking.getStartTime() + " IST (" + booking.getResource().getBuilding()
                            + "). Check-in opens 15 minutes before start.",
                    "BOOKING",
                    booking.getId(),
                    "REMINDER:" + booking.getId()
            );
            booking.setReminderSentAt(Instant.now());
            bookingRepository.save(booking);
            sent++;
        }

        // 2. 24-hour advance reminder (window: [now + 23h, now + 24h])
        List<Booking> dayDue = bookingRepository.findPending24hReminders(
                List.of(BookingStatus.CONFIRMED), now.plusHours(23), now.plusHours(24));
        for (Booking booking : dayDue) {
            notificationService.sendIdempotent(
                    booking.getUser(),
                    NotificationType.BOOKING_REMINDER,
                    "24h Reminder: " + booking.getResource().getName(),
                    "Your reservation " + booking.getBookingReference() + " is tomorrow ("
                            + booking.getBookingDate() + " at " + booking.getStartTime() + " IST). "
                            + "Cancel early if your plans change so others can use the space.",
                    "BOOKING",
                    booking.getId(),
                    "REMINDER_24H:" + booking.getId()
            );
            booking.setReminder24hSentAt(Instant.now());
            bookingRepository.save(booking);
            sent++;
        }
        return sent;
    }

    @Scheduled(fixedDelayString = "${slotsync.booking.lifecycle-poll-interval-ms:120000}", initialDelay = 30000)
    public void reconcileBookingLifecycle() {
        if (!schedulerLockService.tryClaim(JOB_BOOKING_LIFECYCLE, Duration.ofSeconds(90))) {
            return;
        }
        try {
            String summary = runLifecycleTransaction();
            schedulerLockService.release(JOB_BOOKING_LIFECYCLE, "OK", summary);
        } catch (Exception ex) {
            log.warn("Booking lifecycle job error: {}", ex.getMessage());
            schedulerLockService.release(JOB_BOOKING_LIFECYCLE, "ERROR", ex.getMessage());
        }
    }

    @Transactional
    protected String runLifecycleTransaction() {
        LocalDateTime now = LocalDateTime.now(campusClock);
        int completed = 0;
        int noShow = 0;

        // Lock each booking row before transitioning so manual QR check-in cannot race with NO_SHOW
        List<Booking> finished = bookingRepository.findEndedByStatus(BookingStatus.CHECKED_IN, now);
        for (Booking candidate : finished) {
            Booking locked = bookingRepository.findByIdForUpdate(candidate.getId()).orElse(null);
            if (locked != null && locked.getStatus() == BookingStatus.CHECKED_IN
                    && locked.getEndDateTime().isBefore(now)) {
                locked.setStatus(BookingStatus.COMPLETED);
                bookingRepository.save(locked);
                completed++;
            }
        }

        List<Booking> noShows = bookingRepository.findNoShowCandidates(now.minusMinutes(20));
        for (Booking candidate : noShows) {
            if (!candidate.getEndDateTime().isBefore(now)) {
                continue;
            }
            Booking locked = bookingRepository.findByIdForUpdate(candidate.getId()).orElse(null);
            if (locked != null && locked.getStatus() == BookingStatus.CONFIRMED
                    && locked.getCheckedInAt() == null && locked.getEndDateTime().isBefore(now)) {
                locked.setStatus(BookingStatus.NO_SHOW);
                bookingRepository.save(locked);
                noShow++;
            }
        }
        return "completed=" + completed + ",noShow=" + noShow;
    }

    @Scheduled(fixedDelay = 3600000, initialDelay = 60000)
    public void cleanupExpiredIdempotencyKeys() {
        if (!schedulerLockService.tryClaim(JOB_IDEMPOTENCY_CLEANUP, Duration.ofSeconds(120))) {
            return;
        }
        try {
            int deleted = idempotencyService.deleteExpired();
            schedulerLockService.release(JOB_IDEMPOTENCY_CLEANUP, "OK", "deleted=" + deleted);
        } catch (Exception ex) {
            log.warn("Idempotency cleanup job error: {}", ex.getMessage());
            schedulerLockService.release(JOB_IDEMPOTENCY_CLEANUP, "ERROR", ex.getMessage());
        }
    }
}

package com.slotsync.scheduler;

import com.slotsync.config.SlotSyncProperties;
import com.slotsync.entity.Booking;
import com.slotsync.entity.BookingStatus;
import com.slotsync.entity.NotificationType;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.BookingRepository;
import com.slotsync.service.SiteSettingsService;
import com.slotsync.service.WaitingListService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Idempotent background jobs for:
 *   1. Waiting-list offer expiration & queue advancement.
 *   2. Upcoming booking reminders.
 *   3. Booking lifecycle transitions (COMPLETED & NO_SHOW tracking).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class SlotSyncSchedulers {

    private final WaitingListService waitingListService;
    private final BookingRepository bookingRepository;
    private final NotificationService notificationService;
    private final SiteSettingsService siteSettingsService;
    private final SlotSyncProperties properties;
    private final Clock campusClock;

    @Scheduled(fixedDelayString = "${slotsync.waitlist.expiry-poll-interval-ms:60000}", initialDelay = 15000)
    public void processExpiredWaitlistOffers() {
        try {
            int expired = waitingListService.expireOverdueOffers();
            if (expired > 0) {
                log.info("Expired {} overdue waiting-list offers and advanced queues.", expired);
            }
        } catch (Exception ex) {
            log.warn("Waiting-list expiry job error: {}", ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${slotsync.booking.reminder-poll-interval-ms:60000}", initialDelay = 20000)
    @Transactional
    public void sendUpcomingBookingReminders() {
        try {
            LocalDateTime now = LocalDateTime.now(campusClock);
            int leadMinutes = siteSettingsService.getReminderLeadMinutes();
            LocalDateTime windowEnd = now.plusMinutes(leadMinutes);

            List<Booking> due = bookingRepository.findPendingReminders(
                    List.of(BookingStatus.CONFIRMED), now, windowEnd);

            for (Booking booking : due) {
                notificationService.sendIdempotent(
                        booking.getUser(),
                        NotificationType.BOOKING_REMINDER,
                        "Upcoming Reservation: " + booking.getResource().getName(),
                        "Reminder: Booking " + booking.getBookingReference() + " begins at "
                                + booking.getStartTime() + " (" + booking.getResource().getBuilding()
                                + "). Have your QR pass ready for check-in.",
                        "BOOKING",
                        booking.getId(),
                        "REMINDER:" + booking.getId()
                );
                booking.setReminderSentAt(Instant.now());
                bookingRepository.save(booking);
            }
        } catch (Exception ex) {
            log.warn("Booking reminder job error: {}", ex.getMessage());
        }
    }

    @Scheduled(fixedDelayString = "${slotsync.booking.lifecycle-poll-interval-ms:120000}", initialDelay = 30000)
    @Transactional
    public void reconcileBookingLifecycle() {
        try {
            LocalDateTime now = LocalDateTime.now(campusClock);
            // Transition checked-in bookings whose end time has passed to COMPLETED
            List<Booking> finished = bookingRepository.findEndedByStatus(BookingStatus.CHECKED_IN, now);
            for (Booking b : finished) {
                b.setStatus(BookingStatus.COMPLETED);
                bookingRepository.save(b);
            }
            // Also complete confirmed bookings past their end time by >30 min? Mark NO_SHOW if never checked in
            List<Booking> noShows = bookingRepository.findNoShowCandidates(now.minusMinutes(20));
            for (Booking b : noShows) {
                if (b.getEndDateTime().isBefore(now)) {
                    b.setStatus(BookingStatus.NO_SHOW);
                    bookingRepository.save(b);
                }
            }
        } catch (Exception ex) {
            log.warn("Booking lifecycle job error: {}", ex.getMessage());
        }
    }
}

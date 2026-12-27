package com.slotsync.config;

import com.slotsync.entity.*;
import com.slotsync.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/**
 * Opt-in environment-driven seeder.
 *
 * Strictly enforces NO hardcoded admin or demo passwords in source code or SQL:
 *   - Admin account is created only when SEED_ENABLED=true AND BOOTSTRAP_ADMIN_EMAIL + BOOTSTRAP_ADMIN_PASSWORD are supplied.
 *   - Clearly labelled demonstration student/faculty accounts and historical bookings/waitlist/notifications
 *     are created only when SEED_ENABLED=true AND DEMO_SEED_PASSWORD is supplied.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DemoDataSeeder implements ApplicationRunner {

    private final SlotSyncProperties properties;
    private final UserRepository userRepository;
    private final DepartmentRepository departmentRepository;
    private final ResourceRepository resourceRepository;
    private final BookingRepository bookingRepository;
    private final WaitingListRepository waitingListRepository;
    private final NotificationRepository notificationRepository;
    private final BlockedSlotRepository blockedSlotRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock campusClock;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!properties.getSeed().isEnabled()) {
            log.info("Database user/demo seeding is disabled (SEED_ENABLED=false). Reference catalog is managed by Flyway.");
            return;
        }

        seedBootstrapDev();
        seedBootstrapAdmin();
        seedDemoAccountsAndActivity();
    }

    private void seedBootstrapDev() {
        String email = properties.getSeed().getDevEmail();
        String password = properties.getSeed().getDevPassword();
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            log.info("Bootstrap DEV env vars not provided; skipping DEV seed.");
            return;
        }
        if (userRepository.countByRole(Role.DEV) > 0) {
            log.info("Singleton DEV account already exists; skipping DEV seed.");
            return;
        }
        String normalizedEmail = email.trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            return;
        }
        Department gen = departmentRepository.findByCodeIgnoreCase("GEN").orElse(null);
        User dev = User.builder()
                .fullName(properties.getSeed().getDevName())
                .email(normalizedEmail)
                .universityId("DEV-ROOT-001")
                .passwordHash(passwordEncoder.encode(password))
                .role(Role.DEV)
                .department(gen)
                .active(true)
                .bio("Singleton Web Developer account with unrestricted platform control.")
                .build();
        userRepository.save(dev);
        log.info("Provisioned singleton DEV account: {}", normalizedEmail);
    }

    private void seedBootstrapAdmin() {
        String email = properties.getSeed().getAdminEmail();
        String password = properties.getSeed().getAdminPassword();
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            log.info("Bootstrap admin env vars not provided; skipping admin seed.");
            return;
        }
        String normalizedEmail = email.trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            return;
        }
        Department gen = departmentRepository.findByCodeIgnoreCase("GEN").orElse(null);
        User admin = User.builder()
                .fullName(properties.getSeed().getAdminName())
                .email(normalizedEmail)
                .universityId("EMP-ADMIN-001")
                .passwordHash(passwordEncoder.encode(password))
                .role(Role.ADMIN)
                .department(gen)
                .active(true)
                .bio("System administrator provisioned via environment bootstrap.")
                .build();
        userRepository.save(admin);
        log.info("Provisioned bootstrap administrator account: {}", normalizedEmail);
    }

    private void seedDemoAccountsAndActivity() {
        String demoPassword = properties.getSeed().getDemoPassword();
        if (demoPassword == null || demoPassword.isBlank()) {
            log.info("DEMO_SEED_PASSWORD not provided; skipping demonstration user & booking seed.");
            return;
        }

        Department cse = departmentRepository.findByCodeIgnoreCase("CSE").orElse(null);
        Department ece = departmentRepository.findByCodeIgnoreCase("ECE").orElse(null);
        Department bus = departmentRepository.findByCodeIgnoreCase("BUS").orElse(null);
        Department des = departmentRepository.findByCodeIgnoreCase("DES").orElse(null);

        String hash = passwordEncoder.encode(demoPassword);

        User student1 = upsertDemoUser("Aarav Sharma (Demo)", "aarav.student@demo.slotsync.edu", "STU-2026-101", hash, Role.STUDENT, cse);
        User student2 = upsertDemoUser("Maya Lin (Demo)", "maya.student@demo.slotsync.edu", "STU-2026-102", hash, Role.STUDENT, ece);
        User student3 = upsertDemoUser("Rohan Patel (Demo)", "rohan.student@demo.slotsync.edu", "STU-2026-103", hash, Role.STUDENT, des);
        User faculty1 = upsertDemoUser("Dr. Elena Vance (Demo)", "elena.faculty@demo.slotsync.edu", "FAC-2026-011", hash, Role.FACULTY, cse);
        User faculty2 = upsertDemoUser("Prof. David Kim (Demo)", "david.faculty@demo.slotsync.edu", "FAC-2026-012", hash, Role.FACULTY, bus);

        if (bookingRepository.count() > 0) {
            return; // Already seeded historical bookings
        }

        List<Resource> resources = resourceRepository.findAllByOrderByNameAsc();
        if (resources.isEmpty()) {
            return;
        }

        Resource aiLab = findByCode(resources, "LAB-AI-301", resources.get(0));
        Resource sysLab = findByCode(resources, "LAB-SYS-204", resources.get(0));
        Resource seminarHall = findByCode(resources, "HALL-INN-101", resources.get(0));
        Resource skyline = findByCode(resources, "MTG-SKY-305", resources.get(0));
        Resource buildPod = findByCode(resources, "DEV-CAP-108", resources.get(0));
        Resource projector = findByCode(resources, "EQP-PRJ-01", resources.get(0));

        LocalDate today = LocalDate.now(campusClock);

        // Historical completed bookings over the past week
        saveBooking(aiLab, student1, today.minusDays(5), 10, 12, "CNN Training Sprint (Demo)", 2, BookingStatus.COMPLETED);
        saveBooking(sysLab, faculty1, today.minusDays(4), 14, 16, "Distributed Systems Lab Exam (Demo)", 32, BookingStatus.COMPLETED);
        saveBooking(skyline, student2, today.minusDays(3), 11, 13, "Capstone Design Sync (Demo)", 6, BookingStatus.COMPLETED);
        saveBooking(buildPod, student3, today.minusDays(2), 9, 12, "Mechanical Chassis Assembly (Demo)", 3, BookingStatus.COMPLETED);
        saveBooking(projector, faculty2, today.minusDays(2), 15, 17, "Guest Lecture AV Kit (Demo)", 1, BookingStatus.COMPLETED);
        saveBooking(skyline, student1, today.minusDays(1), 16, 17, "Algorithm Study Group (Demo)", 4, BookingStatus.CANCELLED);
        saveBooking(seminarHall, faculty2, today.minusDays(3), 10, 12, "Quarterly Strategy Symposium (Demo)", 120, BookingStatus.COMPLETED);

        // Upcoming / active bookings
        Booking bTomorrow = saveBooking(skyline, student1, today.plusDays(1), 10, 12, "Senior Thesis Planning (Demo)", 6, BookingStatus.CONFIRMED);
        saveBooking(aiLab, student2, today.plusDays(1), 14, 16, "Transformer Fine-Tuning (Demo)", 4, BookingStatus.CONFIRMED);
        saveBooking(seminarHall, faculty1, today.plusDays(3), 13, 15, "AI Ethics Keynote (Demo)", 150, BookingStatus.PENDING_APPROVAL);
        saveBooking(projector, student3, today.plusDays(2), 11, 13, "Design Showcase Rehearsal (Demo)", 1, BookingStatus.CONFIRMED);

        // Sample maintenance block
        blockedSlotRepository.save(BlockedSlot.builder()
                .resource(sysLab)
                .startDateTime(LocalDateTime.of(today.plusDays(4), LocalTime.of(8, 0)))
                .endDateTime(LocalDateTime.of(today.plusDays(4), LocalTime.of(12, 0)))
                .reason("Planned switch firmware upgrade & rack maintenance (Demo)")
                .blockType(BlockType.MAINTENANCE)
                .createdBy(faculty1)
                .build());

        // Sample waiting-list record overlapping Aarav's skyline booking tomorrow
        waitingListRepository.save(WaitingListEntry.builder()
                .resource(skyline)
                .user(student2)
                .requestedDate(bTomorrow.getBookingDate())
                .requestedStartTime(bTomorrow.getStartTime())
                .requestedEndTime(bTomorrow.getEndTime())
                .startDateTime(bTomorrow.getStartDateTime())
                .endDateTime(bTomorrow.getEndDateTime())
                .seatsRequested(skyline.getCapacity())
                .purpose("IEEE Chapter Committee Review (Demo)")
                .urgencyLevel(UrgencyLevel.HIGH)
                .previousFailedAttempts(1)
                .fairnessAdjustmentScore(85.0)
                .priorityScore(56.5)
                .status(WaitingListStatus.WAITING)
                .activeKey(WaitingListEntry.buildActiveKey(student2.getId(), skyline.getId(),
                        bTomorrow.getStartDateTime(), bTomorrow.getEndDateTime()))
                .build());

        // Sample notifications
        notificationRepository.save(Notification.builder()
                .user(student1)
                .type(NotificationType.BOOKING_CONFIRMED)
                .title("Welcome to SlotSync (Demo)")
                .message("Your demonstration reservation " + bTomorrow.getBookingReference()
                        + " for " + skyline.getName() + " is confirmed.")
                .referenceType("BOOKING")
                .referenceId(bTomorrow.getId())
                .idempotencyKey("DEMO_WELCOME:" + student1.getId())
                .read(false)
                .build());
        notificationRepository.save(Notification.builder()
                .user(student2)
                .type(NotificationType.WAITING_LIST_JOINED)
                .title("Queued for Skyline Collaboration Room A")
                .message("You are #1 on the priority waiting list for tomorrow's 10:00–12:00 slot.")
                .referenceType("WAITING_LIST")
                .idempotencyKey("DEMO_WL:" + student2.getId())
                .read(false)
                .build());

        log.info("Seeded demonstration users, historical bookings, waiting list, maintenance block, and notifications.");
    }

    private User upsertDemoUser(String name, String email, String uniId, String hash, Role role, Department dept) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> userRepository.save(User.builder()
                .fullName(name)
                .email(email)
                .universityId(uniId)
                .passwordHash(hash)
                .role(role)
                .department(dept)
                .active(true)
                .bio("Clearly labelled demonstration account for SlotSync evaluation.")
                .build()));
    }

    private Booking saveBooking(Resource resource, User user, LocalDate date, int startH, int endH,
                                String purpose, int seats, BookingStatus status) {
        LocalTime st = LocalTime.of(startH, 0);
        LocalTime et = LocalTime.of(endH, 0);
        return bookingRepository.save(Booking.builder()
                .bookingReference("SYN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .resource(resource)
                .user(user)
                .bookingDate(date)
                .startTime(st)
                .endTime(et)
                .startDateTime(LocalDateTime.of(date, st))
                .endDateTime(LocalDateTime.of(date, et))
                .purpose(purpose)
                .attendeeCount(seats)
                .seatsReserved(seats)
                .status(status)
                .qrToken(UUID.randomUUID().toString())
                .checkedInAt(status == BookingStatus.COMPLETED ? Instant.now() : null)
                .cancelledAt(status == BookingStatus.CANCELLED ? Instant.now() : null)
                .cancellationReason(status == BookingStatus.CANCELLED ? "Schedule shifted (Demo)" : null)
                .build());
    }

    private Resource findByCode(List<Resource> resources, String code, Resource fallback) {
        return resources.stream().filter(r -> code.equalsIgnoreCase(r.getCode())).findFirst().orElse(fallback);
    }
}

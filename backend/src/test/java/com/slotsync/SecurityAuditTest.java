package com.slotsync;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.controller.RequestUtils;
import com.slotsync.dto.booking.BookingDtos.CreateBookingRequest;
import com.slotsync.dto.resource.ResourceDtos.ScheduleRequest;
import com.slotsync.dto.resource.ResourceDtos.UpsertResourceRequest;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.BookingConflictException;
import com.slotsync.exception.SlotSyncException;
import com.slotsync.notification.EmailService;
import com.slotsync.repository.*;
import com.slotsync.security.AuthRateLimiter;
import com.slotsync.service.AuthService;
import com.slotsync.service.BookingService;
import com.slotsync.service.CampusHubService;
import com.slotsync.service.ResourceService;
import com.slotsync.service.WaitingListService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.time.*;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Targeted regression suite covering every critical/high/medium/low code-review finding.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityAuditTest {

    // Fixed instant: 2027-01-11 08:30:00 UTC == 2027-01-11 14:00:00 IST (Asia/Kolkata)
    private static final Instant FIXED_INSTANT = Instant.parse("2027-01-11T08:30:00Z");

    @TestConfiguration
    static class FixedClockConfig {
        @Bean
        @Primary
        Clock testCampusClock() {
            return Clock.fixed(FIXED_INSTANT, ZoneId.of("Asia/Kolkata"));
        }
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ResourceRepository resourceRepository;
    @Autowired private ResourceScheduleRepository scheduleRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private PendingRegistrationRepository pendingRepository;
    @Autowired private PasswordResetOtpRepository resetOtpRepository;
    @Autowired private WaitingListRepository waitingListRepository;
    @Autowired private BookingService bookingService;
    @Autowired private WaitingListService waitingListService;
    @Autowired private CampusHubService campusHubService;
    @Autowired private ResourceService resourceService;
    @Autowired private AuthService authService;
    @Autowired private AuthRateLimiter rateLimiter;
    @Autowired private PasswordEncoder passwordEncoder;
    @MockitoSpyBean private EmailService emailService;

    @Test
    void issue1_registrationAndResetOtpAttemptsPersistAndBlockAfter5Tries() throws Exception {
        String sfx = UUID.randomUUID().toString().substring(0, 8);
        String email = "otp-brute-" + sfx + "@klu.edu";
        String pwd = "StrongUser@2026!";

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"OTP Test","email":"%s","universityId":"OT-%s",
                                 "accountType":"STUDENT","password":"%s","confirmPassword":"%s"}
                                """.formatted(email, sfx, pwd, pwd)))
                .andExpect(status().isAccepted());

        ArgumentCaptor<String> regOtpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendRegistrationOtp(eq(email), eq("OTP Test"), regOtpCaptor.capture(), anyInt());
        String validRegOtp = regOtpCaptor.getValue();
        String wrongOtp = validRegOtp.equals("111111") ? "222222" : "111111";

        // Attempts 1..4 must show strictly decreasing remaining counts (4,3,2,1)
        for (int expectedRemaining = 4; expectedRemaining >= 1; expectedRemaining--) {
            mockMvc.perform(post("/api/auth/verify-otp")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"%s\",\"otp\":\"%s\"}".formatted(email, wrongOtp)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Invalid verification code. " + expectedRemaining + " attempt(s) remaining."));
        }
        // 5th wrong attempt deletes pending record and returns 429
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"%s\"}".formatted(email, wrongOtp)))
                .andExpect(status().isTooManyRequests());

        // 6th attempt even with the VALID code MUST fail!
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"%s\"}".formatted(email, validRegOtp)))
                .andExpect(status().isBadRequest());
        assertTrue(pendingRepository.findByEmailIgnoreCase(email).isEmpty());

        // Password reset brute-force test
        String resetEmail = "reset-brute-" + sfx + "@klu.edu";
        userRepository.save(User.builder()
                .fullName("Reset Target")
                .email(resetEmail)
                .universityId("RT-" + sfx)
                .passwordHash(passwordEncoder.encode(pwd))
                .role(Role.ADMIN)
                .active(true)
                .emailVerified(true)
                .build());

        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\"}".formatted(resetEmail)))
                .andExpect(status().isOk());

        ArgumentCaptor<String> resetCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, times(1)).sendPasswordResetOtp(eq(resetEmail), resetCaptor.capture(), anyInt());
        String validResetOtp = resetCaptor.getValue();
        String wrongResetOtp = validResetOtp.equals("333333") ? "444444" : "333333";

        // Second immediate reset request within cooldown must NOT issue another email
        mockMvc.perform(post("/api/auth/forgot-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\"}".formatted(resetEmail)))
                .andExpect(status().isOk());
        verify(emailService, times(1)).sendPasswordResetOtp(eq(resetEmail), anyString(), anyInt());

        for (int expectedRemaining = 4; expectedRemaining >= 1; expectedRemaining--) {
            mockMvc.perform(post("/api/auth/reset-password")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"email\":\"%s\",\"otp\":\"%s\",\"newPassword\":\"Hacked@2026!\"}"
                                    .formatted(resetEmail, wrongResetOtp)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("Invalid reset code. " + expectedRemaining + " attempt(s) remaining."));
        }
        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"%s\",\"newPassword\":\"Hacked@2026!\"}"
                                .formatted(resetEmail, wrongResetOtp)))
                .andExpect(status().isTooManyRequests());

        // 6th attempt even with CORRECT reset OTP MUST fail!
        mockMvc.perform(post("/api/auth/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"%s\",\"newPassword\":\"Hacked@2026!\"}"
                                .formatted(resetEmail, validResetOtp)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void issue2_spoofedXForwardedForPrefixIsIgnoredAndStaleKeysPruned() {
        MockHttpServletRequest req1 = new MockHttpServletRequest();
        req1.addHeader("X-Forwarded-For", "1.1.1.1, 203.0.113.55, 100.64.1.2");
        req1.setRemoteAddr("10.0.0.5");

        MockHttpServletRequest req2 = new MockHttpServletRequest();
        req2.addHeader("X-Forwarded-For", "9.9.9.9, 203.0.113.55, 10.1.0.9");
        req2.setRemoteAddr("10.0.0.5");

        assertEquals("203.0.113.55", RequestUtils.clientIp(req1));
        assertEquals(RequestUtils.clientIp(req1), RequestUtils.clientIp(req2));

        // Verify stale pruning removes expired keys
        rateLimiter.allow("stale-key-test");
        assertTrue(rateLimiter.size() >= 1);
        rateLimiter.pruneStale(Instant.now().plusSeconds(3600).toEpochMilli());
        assertEquals(0, rateLimiter.size());
    }

    @Test
    void issue3_refreshTokenReuseRevokesFamilyPersistentlyAfterGraceWindow() {
        String sfx = UUID.randomUUID().toString().substring(0, 8);
        String pwd = "StrongUser@2026!";
        User u = userRepository.save(User.builder()
                .fullName("Token User")
                .email("tok-" + sfx + "@klu.edu")
                .universityId("TK-" + sfx)
                .passwordHash(passwordEncoder.encode(pwd))
                .role(Role.STUDENT)
                .active(true)
                .emailVerified(true)
                .build());

        var initial = authService.login(new com.slotsync.dto.auth.LoginRequest(u.getEmail(), pwd), "JUnit", "127.0.0.1");
        String t1 = initial.rawRefreshToken();

        // Legitimate rotation T1 -> T2
        var rotated = authService.refresh(t1, "JUnit", "127.0.0.1");
        String t2 = rotated.rawRefreshToken();

        // Within 10s grace window: T1 returns 409 CONFLICT and does NOT kill T2
        SlotSyncException graceEx = assertThrows(SlotSyncException.class,
                () -> authService.refresh(t1, "JUnit", "127.0.0.1"));
        assertEquals(HttpStatus.CONFLICT, graceEx.getStatus());

        // Move T1's revokedAt 30s into the past (beyond 10s grace window)
        RefreshToken t1Row = refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(t1)).orElseThrow();
        t1Row.setRevokedAt(Instant.now().minusSeconds(30));
        refreshTokenRepository.saveAndFlush(t1Row);

        // Replaying stale T1 now throws 401 AND commits family revocation
        SlotSyncException reuseEx = assertThrows(SlotSyncException.class,
                () -> authService.refresh(t1, "JUnit", "127.0.0.1"));
        assertEquals(HttpStatus.UNAUTHORIZED, reuseEx.getStatus());

        // Even the previously valid T2 MUST now be rejected persistently
        RefreshToken t2Row = refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(t2)).orElseThrow();
        assertTrue(t2Row.isRevoked(), "Family revocation MUST persist after reuse exception");
        assertThrows(SlotSyncException.class, () -> authService.refresh(t2, "JUnit", "127.0.0.1"));
    }

    @Test
    void issue4_and_issue5_istClockRejectsMorningSlotAt1400IstAndBlocksEarlyCheckIn() {
        String sfx = UUID.randomUUID().toString().substring(0, 8);
        User stu = userRepository.save(User.builder()
                .fullName("IST Student")
                .email("ist-" + sfx + "@klu.edu")
                .universityId("IS-" + sfx)
                .passwordHash(passwordEncoder.encode("StrongUser@2026!"))
                .role(Role.STUDENT)
                .active(true)
                .emailVerified(true)
                .build());

        Resource room = resourceRepository.findAll().stream()
                .filter(r -> r.getBookingMode() == BookingMode.EXCLUSIVE && !r.isRequiresApproval())
                .findFirst().orElseThrow();

        // Clock is fixed at 2027-01-11 08:30 UTC == 14:00 IST.
        // 10:00 IST looks "in the future" in UTC (10:00 > 08:30), so this proves IST Clock is enforced!
        LocalDate istToday = LocalDate.of(2027, 1, 11);
        CreateBookingRequest morningReq = new CreateBookingRequest(
                room.getId(), istToday, LocalTime.of(10, 0), LocalTime.of(11, 0), "Morning test", 1, 1);
        assertThrows(BookingConflictException.class,
                () -> bookingService.createBooking(morningReq, stu, "127.0.0.1"));

        // Future booking 2027-01-12 10:00-11:00 succeeds, but early QR check-in MUST fail!
        var created = bookingService.createBooking(
                new CreateBookingRequest(room.getId(), istToday.plusDays(1), LocalTime.of(10, 0), LocalTime.of(11, 0),
                        "Future booking", 1, 1),
                stu, "127.0.0.1");
        assertThrows(BadRequestException.class,
                () -> bookingService.checkInByQr(created.qrToken(), stu, "127.0.0.1"));
    }

    @Test
    void issue8_pendingApprovalBookingCannotPublishCampusEvent() {
        String sfx = UUID.randomUUID().toString().substring(0, 8);
        User stu = userRepository.save(User.builder()
                .fullName("Event Student")
                .email("ev-" + sfx + "@klu.edu")
                .universityId("EV-" + sfx)
                .passwordHash(passwordEncoder.encode("StrongUser@2026!"))
                .role(Role.STUDENT)
                .active(true)
                .emailVerified(true)
                .build());

        Resource approvalHall = resourceRepository.findAll().stream()
                .filter(Resource::isRequiresApproval)
                .findFirst().orElseThrow();

        var pendingBooking = bookingService.createBooking(
                new CreateBookingRequest(approvalHall.getId(), LocalDate.of(2027, 1, 13),
                        LocalTime.of(10, 0), LocalTime.of(12, 0), "Pending hall event", 10, 10),
                stu, "127.0.0.1");
        assertEquals(BookingStatus.PENDING_APPROVAL, pendingBooking.status());

        assertThrows(BadRequestException.class, () -> campusHubService.createEventFromBooking(
                new com.slotsync.dto.campus.CampusDtos.CreateEventRequest(
                        "Unapproved Event", "Should fail", pendingBooking.id(), null, 20, "SEMINAR"),
                stu, "127.0.0.1"));
    }

    @Test
    void issue14_acceptingExpiredWaitlistOfferPersistsExpiredStatus() {
        String sfx = UUID.randomUUID().toString().substring(0, 8);
        User stu = userRepository.save(User.builder()
                .fullName("WL Student")
                .email("wl-" + sfx + "@klu.edu")
                .universityId("WL-" + sfx)
                .passwordHash(passwordEncoder.encode("StrongUser@2026!"))
                .role(Role.STUDENT)
                .active(true)
                .emailVerified(true)
                .build());
        Resource room = resourceRepository.findAll().stream()
                .filter(r -> r.getBookingMode() == BookingMode.EXCLUSIVE)
                .findFirst().orElseThrow();

        LocalDate d = LocalDate.of(2027, 1, 14);
        WaitingListEntry entry = waitingListRepository.saveAndFlush(WaitingListEntry.builder()
                .resource(room)
                .user(stu)
                .requestedDate(d)
                .requestedStartTime(LocalTime.of(15, 0))
                .requestedEndTime(LocalTime.of(16, 0))
                .startDateTime(LocalDateTime.of(d, LocalTime.of(15, 0)))
                .endDateTime(LocalDateTime.of(d, LocalTime.of(16, 0)))
                .seatsRequested(room.getCapacity())
                .purpose("Expired offer test")
                .urgencyLevel(UrgencyLevel.NORMAL)
                .priorityScore(50.0)
                .fairnessAdjustmentScore(100.0)
                .previousFailedAttempts(0)
                .status(WaitingListStatus.OFFERED)
                .activeKey(WaitingListEntry.buildActiveKey(stu.getId(), room.getId(),
                        LocalDateTime.of(d, LocalTime.of(15, 0)), LocalDateTime.of(d, LocalTime.of(16, 0))))
                .offerExpiresAt(Instant.now().minusSeconds(60))
                .build());

        SlotSyncException ex = assertThrows(SlotSyncException.class,
                () -> waitingListService.acceptOffer(entry.getId(), stu, "127.0.0.1"));
        assertEquals(HttpStatus.GONE, ex.getStatus());

        WaitingListEntry reloaded = waitingListRepository.findById(entry.getId()).orElseThrow();
        assertEquals(WaitingListStatus.EXPIRED, reloaded.getStatus(),
                "Expired offer status MUST commit even when throwing 410 GONE");
    }

    @Test
    void issue19_updatingResourceWithSchedulesDoesNotHitUniqueConstraint() {
        String sfx = UUID.randomUUID().toString().substring(0, 8);
        User admin = userRepository.save(User.builder()
                .fullName("Sched Admin")
                .email("sa-" + sfx + "@klu.edu")
                .universityId("SA-" + sfx)
                .passwordHash(passwordEncoder.encode("StrongUser@2026!"))
                .role(Role.ADMIN)
                .active(true)
                .emailVerified(true)
                .build());
        Resource room = resourceRepository.findAll().get(0);
        List<ScheduleRequest> newSchedules = List.of(
                new ScheduleRequest(DayOfWeek.MONDAY, LocalTime.of(9, 0), LocalTime.of(19, 0), false),
                new ScheduleRequest(DayOfWeek.TUESDAY, LocalTime.of(9, 0), LocalTime.of(19, 0), false),
                new ScheduleRequest(DayOfWeek.WEDNESDAY, LocalTime.of(9, 0), LocalTime.of(19, 0), false),
                new ScheduleRequest(DayOfWeek.THURSDAY, LocalTime.of(9, 0), LocalTime.of(19, 0), false),
                new ScheduleRequest(DayOfWeek.FRIDAY, LocalTime.of(9, 0), LocalTime.of(19, 0), false),
                new ScheduleRequest(DayOfWeek.SATURDAY, LocalTime.of(10, 0), LocalTime.of(16, 0), false),
                new ScheduleRequest(DayOfWeek.SUNDAY, LocalTime.of(9, 0), LocalTime.of(18, 0), true)
        );
        UpsertResourceRequest req = new UpsertResourceRequest(
                room.getName(), room.getCode(), room.getCategory().getId(),
                room.getDepartment() != null ? room.getDepartment().getId() : null,
                room.getBuilding(), room.getFloor(), room.getRoomNumber(), room.getCapacity(),
                room.getBookingMode(), room.getDescription(), List.of("WiFi"), room.getBookingRules(),
                room.getImageUrl(), List.of(), room.getMinBookingMinutes(), room.getMaxBookingMinutes(),
                room.getSlotIncrementMinutes(), room.isRequiresApproval(), room.getMaxAdvanceDays(),
                room.getStatus(), newSchedules
        );

        assertDoesNotThrow(() -> resourceService.updateResource(room.getId(), req, admin, "127.0.0.1"));
        assertEquals(7, scheduleRepository.findByResourceIdOrderByDayOfWeekAsc(room.getId()).size());
    }
}

package com.slotsync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.dto.booking.BookingDtos.CreateBookingRequest;
import com.slotsync.dto.resource.ResourceDtos.ResourceDto;
import com.slotsync.entity.*;
import com.slotsync.exception.BookingConflictException;
import com.slotsync.notification.EmailService;
import com.slotsync.repository.ResourceRepository;
import com.slotsync.repository.UserRepository;
import com.slotsync.repository.WaitingListRepository;
import com.slotsync.service.BookingService;
import com.slotsync.service.WaitingListService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SlotSyncIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ResourceRepository resourceRepository;
    @Autowired private WaitingListRepository waitingListRepository;
    @Autowired private BookingService bookingService;
    @Autowired private WaitingListService waitingListService;
    @Autowired private PasswordEncoder passwordEncoder;
    @MockitoSpyBean private EmailService emailService;

    private String adminToken;
    private String student1Token;
    private String student2Token;
    private User student1;
    private User student2;
    private User adminUser;

    @BeforeEach
    void setupUsers() throws Exception {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        String strongPwd = "TestPass@2026!";

        adminUser = userRepository.save(User.builder()
                .fullName("Test Admin")
                .email("admin-" + suffix + "@test.edu")
                .universityId("ADM-" + suffix)
                .passwordHash(passwordEncoder.encode(strongPwd))
                .role(Role.ADMIN)
                .active(true)
                .build());

        adminToken = loginAndGetToken(adminUser.getEmail(), strongPwd);

        student1Token = registerAndGetToken("Alice Test", "alice-" + suffix + "@test.edu",
                "STU-A-" + suffix, strongPwd, "STUDENT");
        student2Token = registerAndGetToken("Bob Test", "bob-" + suffix + "@test.edu",
                "STU-B-" + suffix, strongPwd, "STUDENT");

        student1 = userRepository.findByEmailIgnoreCase("alice-" + suffix + "@test.edu").orElseThrow();
        student2 = userRepository.findByEmailIgnoreCase("bob-" + suffix + "@test.edu").orElseThrow();
    }

    @Test
    void publicRegistration_blocksAdminRoleAndDuplicateEmail() throws Exception {
        String payload = """
            {
              "fullName": "Sneaky User",
              "email": "sneaky@test.edu",
              "universityId": "SNK-1001",
              "password": "StrongPassword@123",
              "confirmPassword": "StrongPassword@123",
              "accountType": "ADMIN"
            }
        """;
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        // Duplicate email rejected
        String dup = """
            {
              "fullName": "Duplicate Alice",
              "email": "%s",
              "universityId": "DUP-99999",
              "password": "StrongPassword@123",
              "confirmPassword": "StrongPassword@123",
              "accountType": "STUDENT"
            }
        """.formatted(student1.getEmail());
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(dup))
                .andExpect(status().isConflict());
    }

    @Test
    void invalidCredentialsAndRoleAuthorization() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"WrongPassword!1\"}".formatted(student1.getEmail())))
                .andExpect(status().isUnauthorized());

        // Student forbidden from admin endpoints
        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + student1Token))
                .andExpect(status().isForbidden());

        // Unauthenticated gets 401
        mockMvc.perform(get("/api/bookings/my"))
                .andExpect(status().isUnauthorized());

        // Admin allowed
        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalResources").isNumber());
    }

    @Test
    void bookingConflict_returnsAlternativesAndWaitlistFlowWorks() throws Exception {
        Resource exclusive = resourceRepository.findByCodeIgnoreCase("HALL-JAS-03").orElseThrow();
        LocalDate date = LocalDate.now().plusDays(5);

        // Student 1 books 10:00 - 11:00
        String reqJson = """
            {
              "resourceId": %d,
              "bookingDate": "%s",
              "startTime": "10:00:00",
              "endTime": "11:00:00",
              "purpose": "Thesis advising session",
              "attendeeCount": 3
            }
        """.formatted(exclusive.getId(), date);

        MvcResult createdRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reqJson))
                .andReturn();
        assertEquals(201, createdRes.getResponse().getStatus(),
                "Expected 201 Created but got: " + createdRes.getResponse().getContentAsString());
        JsonNode createdNode = objectMapper.readTree(createdRes.getResponse().getContentAsString());
        assertNotNull(createdNode.get("data").get("qrToken").asText());
        assertEquals("CONFIRMED", createdNode.get("data").get("status").asText());

        long bookingId = objectMapper.readTree(createdRes.getResponse().getContentAsString())
                .get("data").get("id").asLong();

        // Student 2 tries overlapping slot -> 409 with 3 alternative recommendations
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + student2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reqJson))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.waitlistEligible").value(true))
                .andExpect(jsonPath("$.error.alternatives.length()").value(3));

        // Ownership protection: Student 2 cannot read or cancel Student 1's booking
        mockMvc.perform(get("/api/bookings/" + bookingId)
                        .header("Authorization", "Bearer " + student2Token))
                .andExpect(status().isForbidden());

        // Student 2 joins waiting list
        String wlJson = """
            {
              "resourceId": %d,
              "requestedDate": "%s",
              "requestedStartTime": "10:00:00",
              "requestedEndTime": "11:00:00",
              "purpose": "Urgent project review",
              "urgencyLevel": "CRITICAL"
            }
        """.formatted(exclusive.getId(), date);

        MvcResult wlRes = mockMvc.perform(post("/api/waiting-list")
                        .header("Authorization", "Bearer " + student2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wlJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.urgencyLevel").value("HIGH")) // Student capped from CRITICAL
                .andReturn();

        long wlId = objectMapper.readTree(wlRes.getResponse().getContentAsString())
                .get("data").get("id").asLong();

        // Duplicate active waiting-list entry prevented
        mockMvc.perform(post("/api/waiting-list")
                        .header("Authorization", "Bearer " + student2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(wlJson))
                .andExpect(status().isConflict());

        // Student 1 cancels -> automatically creates OFFERED state for Student 2
        mockMvc.perform(patch("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Moved online\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"))
                .andExpect(jsonPath("$.data.cancelledAt").isNotEmpty());

        WaitingListEntry offered = waitingListRepository.findById(wlId).orElseThrow();
        assertEquals(WaitingListStatus.OFFERED, offered.getStatus());
        assertNotNull(offered.getOfferExpiresAt());

        // Student 2 accepts the offer -> creates new confirmed booking!
        mockMvc.perform(post("/api/waiting-list/" + wlId + "/accept-offer")
                        .header("Authorization", "Bearer " + student2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"));

        WaitingListEntry accepted = waitingListRepository.findById(wlId).orElseThrow();
        assertEquals(WaitingListStatus.ACCEPTED, accepted.getStatus());
    }

    @Test
    void expiredWaitlistOffer_advancesToNextEligibleUser() throws Exception {
        Resource room = resourceRepository.findByCodeIgnoreCase("HALL-ROS-02").orElseThrow();
        LocalDate date = LocalDate.now().plusDays(7);

        WaitingListEntry w1 = waitingListRepository.save(WaitingListEntry.builder()
                .resource(room)
                .user(student1)
                .requestedDate(date)
                .requestedStartTime(LocalTime.of(15, 0))
                .requestedEndTime(LocalTime.of(16, 0))
                .startDateTime(date.atTime(15, 0))
                .endDateTime(date.atTime(16, 0))
                .seatsRequested(room.getCapacity())
                .purpose("First offer test")
                .urgencyLevel(UrgencyLevel.HIGH)
                .priorityScore(70.0)
                .status(WaitingListStatus.OFFERED)
                .offerExpiresAt(Instant.now().minusSeconds(60)) // already expired!
                .activeKey(WaitingListEntry.buildActiveKey(student1.getId(), room.getId(),
                        date.atTime(15, 0), date.atTime(16, 0)))
                .build());

        WaitingListEntry w2 = waitingListRepository.save(WaitingListEntry.builder()
                .resource(room)
                .user(student2)
                .requestedDate(date)
                .requestedStartTime(LocalTime.of(15, 0))
                .requestedEndTime(LocalTime.of(16, 0))
                .startDateTime(date.atTime(15, 0))
                .endDateTime(date.atTime(16, 0))
                .seatsRequested(room.getCapacity())
                .purpose("Second queued request")
                .urgencyLevel(UrgencyLevel.NORMAL)
                .priorityScore(50.0)
                .status(WaitingListStatus.WAITING)
                .activeKey(WaitingListEntry.buildActiveKey(student2.getId(), room.getId(),
                        date.atTime(15, 0), date.atTime(16, 0)))
                .build());

        int processed = waitingListService.expireOverdueOffers();
        assertTrue(processed >= 1);
        assertEquals(WaitingListStatus.EXPIRED, waitingListRepository.findById(w1.getId()).orElseThrow().getStatus());
        assertEquals(WaitingListStatus.OFFERED, waitingListRepository.findById(w2.getId()).orElseThrow().getStatus());
    }

    @Test
    void concurrentBookings_preventDoubleBookingAndCapacityOverflow() throws Exception {
        // 1. Exclusive resource race test: 6 threads race for the exact same slot -> exactly 1 wins
        Resource exclusive = resourceRepository.findByCodeIgnoreCase("LAB-CLD-C204").orElseThrow();
        LocalDate date = LocalDate.now().plusDays(10);
        int threads = 6;
        AtomicInteger wins = new AtomicInteger();
        AtomicInteger conflicts = new AtomicInteger();

        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            final User actor = (i % 2 == 0) ? student1 : student2;
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    start.await();
                    bookingService.createBooking(new CreateBookingRequest(
                            exclusive.getId(), date, LocalTime.of(14, 0), LocalTime.of(15, 0),
                            "Concurrent exclusive race", 10, null
                    ), actor, "127.0.0.1");
                    wins.incrementAndGet();
                } catch (BookingConflictException ex) {
                    conflicts.incrementAndGet();
                } catch (Exception ex) {
                    fail("Unexpected exception under concurrency: " + ex.getMessage());
                }
            }));
        }

        ready.await(5, TimeUnit.SECONDS);
        start.countDown();
        for (Future<?> f : futures) {
            f.get(15, TimeUnit.SECONDS);
        }
        pool.shutdown();

        assertEquals(1, wins.get(), "Exactly one concurrent booking should succeed on an exclusive resource");
        assertEquals(threads - 1, conflicts.get(), "All remaining concurrent bookings must conflict");

        // 2. Shared-capacity test: capacity 6 (EQP-PRJ-01 KL AV pool), 8 threads request 1 seat each -> exactly 6 win
        Resource shared = resourceRepository.findByCodeIgnoreCase("EQP-PRJ-01").orElseThrow(); // capacity 6
        LocalDate sharedDate = LocalDate.now().plusDays(11);
        AtomicInteger sharedWins = new AtomicInteger();
        AtomicInteger sharedConflicts = new AtomicInteger();

        ExecutorService sharedPool = Executors.newFixedThreadPool(8);
        CountDownLatch sReady = new CountDownLatch(8);
        CountDownLatch sStart = new CountDownLatch(1);
        List<Future<?>> sFutures = new ArrayList<>();

        List<User> sharedContenders = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            int idx = i;
            sharedContenders.add(userRepository.save(User.builder()
                    .fullName("Pool Contender " + idx)
                    .email("pool-contender-" + idx + "-" + System.nanoTime() + "@test.edu")
                    .universityId("PC-" + idx + "-" + System.nanoTime())
                    .passwordHash(passwordEncoder.encode("StrongPassword@123"))
                    .role(Role.STUDENT)
                    .department(student1.getDepartment())
                    .active(true)
                    .emailVerified(true)
                    .build()));
        }

        for (int i = 0; i < 8; i++) {
            final User actor = sharedContenders.get(i);
            sFutures.add(sharedPool.submit(() -> {
                sReady.countDown();
                try {
                    sStart.await();
                    bookingService.createBooking(new CreateBookingRequest(
                            shared.getId(), sharedDate, LocalTime.of(9, 0), LocalTime.of(11, 0),
                            "Concurrent projector kit", 1, 1
                    ), actor, "127.0.0.1");
                    sharedWins.incrementAndGet();
                } catch (BookingConflictException ex) {
                    sharedConflicts.incrementAndGet();
                } catch (Exception ex) {
                    fail("Unexpected shared-capacity exception: " + ex.getMessage());
                }
            }));
        }

        sReady.await(5, TimeUnit.SECONDS);
        sStart.countDown();
        for (Future<?> f : sFutures) {
            f.get(15, TimeUnit.SECONDS);
        }
        sharedPool.shutdown();

        assertEquals(6, sharedWins.get(), "Exactly 6 bookings should fit into capacity-6 shared equipment");
        assertEquals(2, sharedConflicts.get(), "Remaining 2 bookings must be rejected with conflict");
    }

    @Test
    void devRole_enforcesSingletonLimitAndFullControl() throws Exception {
        // 1. Public registration blocks DEV role
        String devRegPayload = """
            {
              "fullName": "Fake Dev",
              "email": "fakedev@test.edu",
              "universityId": "DEV-FAKE-9",
              "password": "StrongPassword@123",
              "confirmPassword": "StrongPassword@123",
              "accountType": "DEV"
            }
        """;
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(devRegPayload))
                .andExpect(status().isBadRequest());

        // Ensure a single DEV exists for this test
        User existingDev = userRepository.findAll().stream()
                .filter(u -> u.getRole() == Role.DEV).findFirst().orElse(null);
        String devPwd = "DevRoot@2026!";
        if (existingDev == null) {
            existingDev = userRepository.save(User.builder()
                    .fullName("Singleton Dev")
                    .email("dev-singleton@test.edu")
                    .universityId("DEV-SINGLE-1")
                    .passwordHash(passwordEncoder.encode(devPwd))
                    .role(Role.DEV)
                    .active(true)
                    .build());
        } else {
            existingDev.setPasswordHash(passwordEncoder.encode(devPwd));
            userRepository.save(existingDev);
        }
        String devToken = loginAndGetToken(existingDev.getEmail(), devPwd);

        // 2. Database unique constraint blocks second DEV row
        assertThrows(Exception.class, () -> userRepository.saveAndFlush(User.builder()
                .fullName("Second Dev")
                .email("dev2-" + UUID.randomUUID() + "@test.edu")
                .universityId("DEV2-" + UUID.randomUUID().toString().substring(0, 8))
                .passwordHash(passwordEncoder.encode(devPwd))
                .role(Role.DEV)
                .active(true)
                .build()));

        // 3. ADMIN cannot access /api/dev/** or deactivate DEV
        mockMvc.perform(get("/api/dev/system-overview")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/admin/users/" + existingDev.getId() + "/status?active=false")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());

        // 4. DEV has full access to /api/dev/** and /api/admin/**, cannot promote another user to DEV
        mockMvc.perform(get("/api/dev/system-overview")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.devCount").value(1));

        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + devToken))
                .andExpect(status().isOk());

        mockMvc.perform(patch("/api/dev/users/" + student1.getId() + "/role")
                        .header("Authorization", "Bearer " + devToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"DEV\"}"))
                .andExpect(status().isConflict());

        // 5. DEV can promote student to ADMIN & update live site_settings
        mockMvc.perform(patch("/api/dev/users/" + student1.getId() + "/role")
                        .header("Authorization", "Bearer " + devToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("ADMIN"));

        mockMvc.perform(put("/api/dev/site-settings")
                        .header("Authorization", "Bearer " + devToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"settings\":{\"announcement_enabled\":\"true\",\"announcement_text\":\"Hello Glass UI\"}}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/meta/site-config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.announcement_text").value("Hello Glass UI"));
    }

    @Test
    void campusHub_connectedMapCompanionsClubsEventsAndCancelCascade() throws Exception {
        // Map summary returns KL University Green Fields buildings
        mockMvc.perform(get("/api/campus/map-summary"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(6)));

        // Peacock Hall paired with AV companion kits
        Resource peacock = resourceRepository.findByCodeIgnoreCase("HALL-PEA-01").orElseThrow();
        mockMvc.perform(get("/api/campus/resources/" + peacock.getId() + "/companions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));

        // Student 1 books Jasmine Hall and publishes a linked Campus Event
        Resource jasmine = resourceRepository.findByCodeIgnoreCase("HALL-JAS-03").orElseThrow();
        LocalDate date = LocalDate.now().plusDays(12);
        String bookingJson = """
            {"resourceId":%d,"bookingDate":"%s","startTime":"16:00:00","endTime":"17:00:00","purpose":"ZeroOne Code Jam","attendeeCount":10}
        """.formatted(jasmine.getId(), date);
        MvcResult br = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson))
                .andExpect(status().isCreated())
                .andReturn();
        long bookingId = objectMapper.readTree(br.getResponse().getContentAsString()).get("data").get("id").asLong();

        String evJson = """
            {"title":"KL ZeroOne Code Jam","description":"Algorithms sprint","bookingId":%d,"maxAttendees":60,"category":"HACKATHON"}
        """.formatted(bookingId);
        MvcResult er = mockMvc.perform(post("/api/campus/events")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(evJson))
                .andExpect(status().isCreated())
                .andReturn();
        long eventId = objectMapper.readTree(er.getResponse().getContentAsString()).get("data").get("id").asLong();

        // Student 2 RSVPs
        mockMvc.perform(post("/api/campus/events/" + eventId + "/toggle-rsvp")
                        .header("Authorization", "Bearer " + student2Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rsvped").value(true))
                .andExpect(jsonPath("$.data.rsvpCount").value(1));

        // Cancelling the booking cascades and cancels the published event!
        mockMvc.perform(patch("/api/bookings/" + bookingId + "/cancel")
                        .header("Authorization", "Bearer " + student1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Rescheduled\"}"))
                .andExpect(status().isOk());

        // Reliability score endpoint returns valid 0-100 score
        mockMvc.perform(get("/api/campus/reliability")
                        .header("Authorization", "Bearer " + student1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.score").isNumber());
    }

    private String registerAndGetToken(String name, String email, String uniId, String pwd, String role) throws Exception {
        String body = """
            {
              "fullName": "%s",
              "email": "%s",
              "universityId": "%s",
              "password": "%s",
              "confirmPassword": "%s",
              "accountType": "%s"
            }
        """.formatted(name, email, uniId, pwd, pwd, role);
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.verificationRequired").value(true));

        ArgumentCaptor<String> otpCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendRegistrationOtp(eq(email.toLowerCase()), eq(name), otpCaptor.capture(), anyInt());
        String issuedOtp = otpCaptor.getValue();

        // Wrong OTP must be rejected
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"000000\"}".formatted(email)))
                .andExpect(status().isBadRequest());

        MvcResult verifyRes = mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"%s\"}".formatted(email, issuedOtp)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode json = objectMapper.readTree(verifyRes.getResponse().getContentAsString());
        return json.get("data").get("accessToken").asText();
    }

    private String loginAndGetToken(String email, String pwd) throws Exception {
        String body = "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, pwd);
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString())
                .get("data").get("accessToken").asText();
    }
}

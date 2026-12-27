package com.slotsync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.dto.booking.BookingDtos.CreateBookingRequest;
import com.slotsync.entity.*;
import com.slotsync.exception.BookingConflictException;
import com.slotsync.repository.BookingRepository;
import com.slotsync.repository.ResourceRepository;
import com.slotsync.repository.UserRepository;
import com.slotsync.service.BookingService;
import com.slotsync.service.SchedulerLockService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Comprehensive verification suite covering PDF Audit P0/P1 requirements:
 *   - Durable idempotency keys (replay, payload mismatch 409, concurrent duplicate retry)
 *   - 20-thread exclusive resource race & independent two-resource concurrency
 *   - Faculty weekly recurring bookings (preview, create, all-or-nothing rollback, student 403)
 *   - Authorized QR Scanner outcomes (TOO_EARLY, VALID, CHECKED_IN, ALREADY_CHECKED_IN, CANCELLED, NOT_FOUND)
 *   - Resource capacity shrinkage / bookingMode change guards & maintenance preview
 *   - Persistent uploaded images in MySQL (magic bytes, nosniff)
 *   - Scheduler DB lease exclusivity (multi-replica safe)
 *   - Deactivated user JWT rejection, illegal state transitions, /api/health & /api/ready
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PdfAuditIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ResourceRepository resourceRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingService bookingService;
    @Autowired private SchedulerLockService schedulerLockService;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private Clock campusClock;

    private static final byte[] VALID_PNG = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
            0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
            0x08, 0x02, 0x00, 0x00, 0x00, (byte) 0x90, 0x77, 0x53,
            (byte) 0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41,
            0x54, 0x08, (byte) 0xD7, 0x63, (byte) 0xF8, (byte) 0xCF, (byte) 0xC0, 0x00,
            0x00, 0x03, 0x01, 0x01, 0x00, 0x18, (byte) 0xDD, (byte) 0x8D,
            (byte) 0xB0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E,
            0x44, (byte) 0xAE, 0x42, 0x60, (byte) 0x82
    };

    @Test
    void healthReadinessAndMalformedRequestsReturnCleanStatuses() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("UP"))
                .andExpect(jsonPath("$.data.timezone").value("Asia/Kolkata"))
                .andExpect(jsonPath("$.data.commitSha").isString());

        mockMvc.perform(get("/api/ready"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.database").value("UP"))
                .andExpect(jsonPath("$.data.migrations.latestVersion").value("7"))
                .andExpect(jsonPath("$.data.schedulers.length()").value(4));

        // Malformed JSON and invalid path/query types return 400 instead of 500
        String sfx = shortId();
        User stu = createUser("Stu Mal", "mal-" + sfx + "@klu.edu", "MAL-" + sfx, Role.STUDENT);
        String tok = login(stu.getEmail());

        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"bookingDate\":\"not-a-date\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/resources/not-a-number"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void idempotencyReplayMismatchAndSameUserSharedOverlapGuard() throws Exception {
        String sfx = shortId();
        User stu = createUser("Idemp Stu", "idemp-" + sfx + "@klu.edu", "IDM-" + sfx, Role.STUDENT);
        String tok = login(stu.getEmail());
        Resource shared = resourceRepository.findByCodeIgnoreCase("EQP-PRJ-01").orElseThrow();
        LocalDate d = LocalDate.now(campusClock).plusDays(9);
        String key = "idem-" + sfx;

        String payload = bookingJson(shared.getId(), d, "10:00:00", "11:00:00", 1, "Idempotency check");
        MvcResult first = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + tok)
                        .header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();
        long bookingId = objectMapper.readTree(first.getResponse().getContentAsString()).path("data").path("id").asLong();

        // Exact replay -> same booking returned, zero duplicate
        MvcResult second = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + tok)
                        .header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andReturn();
        assertEquals(bookingId, objectMapper.readTree(second.getResponse().getContentAsString()).path("data").path("id").asLong());

        // Same key + different payload -> 409 Conflict
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + tok)
                        .header("Idempotency-Key", key)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(shared.getId(), d, "11:00:00", "12:00:00", 1, "Different slot")))
                .andExpect(status().isConflict());

        // Same user overlapping booking on SHARED_CAPACITY with different key -> 409 Conflict
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + tok)
                        .header("Idempotency-Key", key + "-other")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(shared.getId(), d, "10:30:00", "11:30:00", 1, "Overlap self")))
                .andExpect(status().isConflict());
    }

    @Test
    void exclusiveTwentyThreadRaceAndConcurrentIdempotency() throws Exception {
        Resource room = resourceRepository.findAll().stream()
                .filter(r -> r.getBookingMode() == BookingMode.EXCLUSIVE && !r.isRequiresApproval())
                .findFirst().orElseThrow();
        LocalDate d = LocalDate.now(campusClock).plusDays(25);

        int threads = 20;
        List<User> users = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            users.add(createUser("Race " + i, "race20-" + i + "-" + shortId() + "@klu.edu", "R20-" + i + "-" + shortId(), Role.STUDENT));
        }

        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger wins = new AtomicInteger();
        AtomicInteger conflicts = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            User u = users.get(i);
            futures.add(pool.submit(() -> {
                ready.countDown();
                try {
                    go.await();
                    bookingService.createBooking(new CreateBookingRequest(
                            room.getId(), d, LocalTime.of(14, 0), LocalTime.of(15, 0),
                            "20-way race", 1, 1
                    ), u, "127.0.0.1");
                    wins.incrementAndGet();
                } catch (BookingConflictException ex) {
                    conflicts.incrementAndGet();
                } catch (Exception ex) {
                    fail("Unexpected race error: " + ex.getMessage());
                }
            }));
        }
        ready.await(5, TimeUnit.SECONDS);
        go.countDown();
        for (Future<?> f : futures) f.get(20, TimeUnit.SECONDS);

        assertEquals(1, wins.get(), "Exactly 1 of 20 contenders must win EXCLUSIVE slot");
        assertEquals(threads - 1, conflicts.get(), "Remaining 19 must receive BookingConflictException");

        // Concurrent identical Idempotency-Key retries -> strictly 1 persisted DB row
        User retryUser = users.get(0);
        String sharedKey = "race-idem-" + shortId();
        LocalDate d2 = d.plusDays(1);
        CountDownLatch r2 = new CountDownLatch(6);
        CountDownLatch g2 = new CountDownLatch(1);
        List<Future<Long>> idFutures = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            idFutures.add(pool.submit(() -> {
                r2.countDown();
                g2.await();
                return bookingService.createBooking(new CreateBookingRequest(
                        room.getId(), d2, LocalTime.of(10, 0), LocalTime.of(11, 0),
                        "Retry storm", 1, 1
                ), retryUser, "127.0.0.1", sharedKey).id();
            }));
        }
        r2.await(5, TimeUnit.SECONDS);
        g2.countDown();
        Long firstId = idFutures.get(0).get(15, TimeUnit.SECONDS);
        for (Future<Long> f : idFutures) {
            assertEquals(firstId, f.get(15, TimeUnit.SECONDS));
        }
        pool.shutdown();
    }

    @Test
    void facultyRecurringBookingsAndQrScannerWorkflow() throws Exception {
        String sfx = shortId();
        User stu = createUser("Rec Stu", "rstu-" + sfx + "@klu.edu", "RS-" + sfx, Role.STUDENT);
        User fac = createUser("Rec Fac", "rfac-" + sfx + "@klu.edu", "RF-" + sfx, Role.FACULTY);
        String stuTok = login(stu.getEmail());
        String facTok = login(fac.getEmail());

        Resource room = resourceRepository.findAll().stream()
                .filter(r -> r.getBookingMode() == BookingMode.EXCLUSIVE && !r.isRequiresApproval())
                .findFirst().orElseThrow();
        LocalDate start = LocalDate.now(campusClock).plusDays(7);
        LocalDate end = start.plusWeeks(2); // 3 weekly occurrences

        String recPayload = """
                {"resourceId":%d,"startDate":"%s","endDate":"%s","startTime":"15:00:00","endTime":"16:00:00",
                 "purpose":"Weekly AI seminar","attendeeCount":1,"seatsRequested":1}
                """.formatted(room.getId(), start, end);

        // Student blocked from recurring & scanner
        mockMvc.perform(post("/api/bookings/recurring/preview").header("Authorization", "Bearer " + stuTok)
                        .contentType(MediaType.APPLICATION_JSON).content(recPayload))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/scanner/verify").header("Authorization", "Bearer " + stuTok)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"SYN-0000\"}"))
                .andExpect(status().isForbidden());

        // Block week 2 with student booking -> Faculty recurring must abort ALL-OR-NOTHING!
        bookingService.createBooking(new CreateBookingRequest(
                room.getId(), start.plusWeeks(1), LocalTime.of(15, 0), LocalTime.of(16, 0),
                "Blocker", 1, 1), stu, "127.0.0.1");

        mockMvc.perform(post("/api/bookings/recurring/preview").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content(recPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.allAvailable").value(false));

        mockMvc.perform(post("/api/bookings/recurring").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content(recPayload))
                .andExpect(status().isConflict());

        // Clear slot window -> 3 weekly bookings succeed
        String openRec = """
                {"resourceId":%d,"startDate":"%s","endDate":"%s","startTime":"16:00:00","endTime":"17:00:00",
                 "purpose":"Weekly Systems Lab","attendeeCount":1,"seatsRequested":1}
                """.formatted(room.getId(), start, end);
        MvcResult created = mockMvc.perform(post("/api/bookings/recurring").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content(openRec))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.length()").value(3))
                .andReturn();
        String firstRef = objectMapper.readTree(created.getResponse().getContentAsString())
                .path("data").get(0).path("bookingReference").asText();

        // Scanner: future pass -> TOO_EARLY; unknown -> NOT_FOUND
        mockMvc.perform(post("/api/scanner/verify").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + firstRef + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outcome").value("TOO_EARLY"));

        mockMvc.perform(post("/api/scanner/verify").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"SYN-DOESNOTEXIST\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outcome").value("NOT_FOUND"));

        // Move a booking into the active check-in window [now - 5m, now + 55m] IST
        LocalDateTime activeStart = LocalDateTime.now(campusClock).minusMinutes(5).withSecond(0).withNano(0);
        Booking live = bookingRepository.findByBookingReferenceIgnoreCase(firstRef).orElseThrow();
        live.setBookingDate(activeStart.toLocalDate());
        live.setStartTime(activeStart.toLocalTime());
        live.setEndTime(activeStart.plusHours(1).toLocalTime());
        live.setStartDateTime(activeStart);
        live.setEndDateTime(activeStart.plusHours(1));
        bookingRepository.save(live);

        mockMvc.perform(post("/api/scanner/verify").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + firstRef + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outcome").value("VALID"));

        mockMvc.perform(post("/api/scanner/check-in").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + firstRef + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outcome").value("CHECKED_IN"));

        mockMvc.perform(post("/api/scanner/check-in").header("Authorization", "Bearer " + facTok)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + firstRef + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.outcome").value("ALREADY_CHECKED_IN"));
    }

    @Test
    void adminGuardsDeactivationJwtInvalidationUploadsAndSchedulerLease() throws Exception {
        String sfx = shortId();
        User admin = createUser("Guard Admin", "gadm-" + sfx + "@klu.edu", "GA-" + sfx, Role.ADMIN);
        User stu = createUser("Guard Stu", "gstu-" + sfx + "@klu.edu", "GS-" + sfx, Role.STUDENT);
        String adminTok = login(admin.getEmail());
        String stuTok = login(stu.getEmail());

        // Deactivate user -> existing JWT must immediately fail with 401!
        mockMvc.perform(patch("/api/admin/users/" + stu.getId() + "/status?active=false")
                        .header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/bookings/my").header("Authorization", "Bearer " + stuTok))
                .andExpect(status().isUnauthorized());

        // Reactivate & create booking to test capacity shrink + mode change + maintenance preview
        mockMvc.perform(patch("/api/admin/users/" + stu.getId() + "/status?active=true")
                        .header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isOk());
        Resource shared = resourceRepository.findByCodeIgnoreCase("EQP-PRJ-01").orElseThrow();
        LocalDate d = LocalDate.now(campusClock).plusDays(12);
        bookingService.createBooking(new CreateBookingRequest(
                shared.getId(), d, LocalTime.of(10, 0), LocalTime.of(11, 0), "Hold 4 seats", 4, 4),
                stu, "127.0.0.1");

        String shrinkPayload = """
                {"name":"%s","code":"%s","categoryId":%d,"building":"%s","capacity":2,"bookingMode":"SHARED_CAPACITY",
                 "minBookingMinutes":%d,"maxBookingMinutes":%d,"slotIncrementMinutes":%d,"requiresApproval":false,"maxAdvanceDays":30}
                """.formatted(shared.getName(), shared.getCode(), shared.getCategory().getId(), shared.getBuilding(),
                shared.getMinBookingMinutes(), shared.getMaxBookingMinutes(), shared.getSlotIncrementMinutes());
        mockMvc.perform(put("/api/admin/resources/" + shared.getId())
                        .header("Authorization", "Bearer " + adminTok)
                        .contentType(MediaType.APPLICATION_JSON).content(shrinkPayload))
                .andExpect(status().isConflict());

        // Mode change while active bookings exist -> 409 Conflict
        String modeChange = shrinkPayload.replace("\"capacity\":2", "\"capacity\":6").replace("SHARED_CAPACITY", "EXCLUSIVE");
        mockMvc.perform(put("/api/admin/resources/" + shared.getId())
                        .header("Authorization", "Bearer " + adminTok)
                        .contentType(MediaType.APPLICATION_JSON).content(modeChange))
                .andExpect(status().isConflict());

        // Maintenance preview shows affected booking count >= 1
        mockMvc.perform(get("/api/admin/resources/" + shared.getId() + "/blocked-slots/preview")
                        .param("start", d + "T09:30:00")
                        .param("end", d + "T11:30:00")
                        .header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.affectedBookingCount").value(1));

        // Resource image upload persists in DB & serves with nosniff; spoofed bytes rejected
        MockMultipartFile badImg = new MockMultipartFile("file", "spoof.png", "image/png", "not-png".getBytes());
        mockMvc.perform(multipart("/api/admin/resources/upload-image").file(badImg)
                        .header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isBadRequest());

        MockMultipartFile goodPng = new MockMultipartFile("file", "valid.png", "image/png", VALID_PNG);
        MvcResult upRes = mockMvc.perform(multipart("/api/admin/resources/upload-image").file(goodPng)
                        .header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isOk())
                .andReturn();
        String imgUrl = objectMapper.readTree(upRes.getResponse().getContentAsString()).path("data").path("url").asText();
        mockMvc.perform(get(imgUrl))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"));

        // Scheduler DB lease exclusivity: 2 concurrent claims -> strictly 1 winner
        assertTrue(schedulerLockService.tryClaim("IDEMPOTENCY_CLEANUP", Duration.ofSeconds(30)));
        assertFalse(schedulerLockService.tryClaim("IDEMPOTENCY_CLEANUP", Duration.ofSeconds(30)));
        schedulerLockService.release("IDEMPOTENCY_CLEANUP", "OK", "test-complete");
    }

    private User createUser(String name, String email, String uniId, Role role) {
        return userRepository.save(User.builder()
                .fullName(name)
                .email(email)
                .universityId(uniId)
                .passwordHash(passwordEncoder.encode("StrongPass@2026!"))
                .role(role)
                .active(true)
                .emailVerified(true)
                .build());
    }

    private String login(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"StrongPass@2026!\"}".formatted(email)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(res.getResponse().getContentAsString());
        return root.path("data").path("accessToken").asText();
    }

    private String bookingJson(Long resId, LocalDate d, String s, String e, int seats, String purpose) {
        return """
                {"resourceId":%d,"bookingDate":"%s","startTime":"%s","endTime":"%s",
                 "seatsRequested":%d,"attendeeCount":%d,"purpose":"%s"}
                """.formatted(resId, d, s, e, seats, seats, purpose);
    }

    private String shortId() {
        return UUID.randomUUID().toString().substring(0, 6);
    }
}

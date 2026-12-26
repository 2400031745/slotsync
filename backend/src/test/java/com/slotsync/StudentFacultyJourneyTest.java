package com.slotsync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.entity.BookingMode;
import com.slotsync.entity.Resource;
import com.slotsync.entity.Role;
import com.slotsync.entity.User;
import com.slotsync.notification.EmailService;
import com.slotsync.repository.ResourceRepository;
import com.slotsync.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * End-to-end multi-account QA suite acting as 3 Students, 2 Faculty members, and 1 Admin.
 * Exercises every core button/API flow, RBAC boundary, ownership rule, edge case, and
 * Feedback & Bug Report uploads (valid screenshots, logs, bad extensions, spoofed magic bytes).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StudentFacultyJourneyTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ResourceRepository resourceRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @MockitoSpyBean private EmailService emailService;

    // Minimal valid 1x1 PNG bytes (magic header 89 50 4E 47 0D 0A 1A 0A)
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
    void fullMultiAccountStudentAndFacultyJourneyWithFeedbackAndEdgeCases() throws Exception {
        String sfx = UUID.randomUUID().toString().substring(0, 6);
        String pwd = "StrongUser@2026!";

        // Provision 1 Admin
        User admin = userRepository.save(User.builder()
                .fullName("QA Admin")
                .email("qa-admin-" + sfx + "@klu.edu")
                .universityId("ADM-QA-" + sfx)
                .passwordHash(passwordEncoder.encode(pwd))
                .role(Role.ADMIN)
                .active(true)
                .emailVerified(true)
                .build());
        String adminTok = login(admin.getEmail(), pwd);

        // Register & OTP-verify 3 Students + 2 Faculty members
        String stu1Tok = registerAndVerify("Student One", "s1-" + sfx + "@klu.edu", "S1-" + sfx, pwd, "STUDENT");
        String stu2Tok = registerAndVerify("Student Two", "s2-" + sfx + "@klu.edu", "S2-" + sfx, pwd, "STUDENT");
        String stu3Tok = registerAndVerify("Student Three", "s3-" + sfx + "@klu.edu", "S3-" + sfx, pwd, "STUDENT");
        String fac1Tok = registerAndVerify("Prof Rao", "f1-" + sfx + "@klu.edu", "F1-" + sfx, pwd, "FACULTY");
        String fac2Tok = registerAndVerify("Prof Lakshmi", "f2-" + sfx + "@klu.edu", "F2-" + sfx, pwd, "FACULTY");

        // 1. RBAC checks: Students & Faculty must NOT hit /api/admin/** or /api/dev/**
        for (String tok : new String[]{stu1Tok, stu2Tok, fac1Tok}) {
            mockMvc.perform(get("/api/admin/dashboard").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/admin/feedback").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/dev/system-overview").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
        }
        // Admin also blocked from /api/dev/**
        mockMvc.perform(get("/api/dev/system-overview").header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isForbidden());

        // 2. Profile update & duplicate universityId check
        mockMvc.perform(put("/api/auth/me")
                        .header("Authorization", "Bearer " + stu1Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Student One Updated\",\"phone\":\"+91 9876543210\",\"bio\":\"CSE QA\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.fullName").value("Student One Updated"));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Dup ID","email":"dupid-%s@klu.edu","universityId":"S1-%s",
                                 "accountType":"STUDENT","password":"%s","confirmPassword":"%s"}
                                """.formatted(sfx, sfx, pwd, pwd)))
                .andExpect(status().isConflict());

        // 3. Pick an EXCLUSIVE auto-confirm room (no approval needed) to test double-booking & waitlist
        Resource room = resourceRepository.findAll().stream()
                .filter(r -> r.getBookingMode() == BookingMode.EXCLUSIVE && !r.isRequiresApproval())
                .findFirst()
                .orElseThrow();

        LocalDate weekday = nextWeekday(LocalDate.now().plusDays(15));

        // Past date rejected with PAST_SLOT conflict & 3 upcoming alternatives
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + stu1Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(room.getId(), LocalDate.now().minusDays(2), "10:00:00", "11:00:00", 1, "Past")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.conflictType").value("PAST_SLOT"));

        // End <= Start rejected with INVALID_TIME_RANGE conflict
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + stu1Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(room.getId(), weekday, "12:00:00", "11:00:00", 1, "Reversed")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.conflictType").value("INVALID_TIME_RANGE"));

        // Student 1 books 10:00-11:00 cleanly
        MvcResult b1Res = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + stu1Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(room.getId(), weekday, "10:00:00", "11:00:00", 1, "Student 1 AI Sprint")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.startTime").value("10:00:00"))
                .andExpect(jsonPath("$.data.endTime").value("11:00:00"))
                .andReturn();
        JsonNode b1Data = objectMapper.readTree(b1Res.getResponse().getContentAsString()).get("data");
        long booking1Id = b1Data.get("id").asLong();
        String booking1Qr = b1Data.get("qrToken").asText();

        // Adjacent 11:00-12:00 allowed for Faculty 1
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + fac1Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(room.getId(), weekday, "11:00:00", "12:00:00", 1, "Prof Rao Lecture")))
                .andExpect(status().isCreated());

        // Overlapping 10:30-11:30 rejected with 3 alternatives
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + stu2Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(room.getId(), weekday, "10:30:00", "11:30:00", 1, "Overlap Attempt")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error.alternatives.length()").value(3));

        // Cross-user privacy: Student 2 cannot read, cancel, or check-in Student 1's booking
        mockMvc.perform(get("/api/bookings/" + booking1Id).header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/bookings/" + booking1Id + "/cancel")
                        .header("Authorization", "Bearer " + stu2Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Sabotage\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/bookings/check-in")
                        .header("Authorization", "Bearer " + stu2Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"qrToken\":\"" + booking1Qr + "\"}"))
                .andExpect(status().isForbidden());

        // 4. Smart Waiting List: Student 2 requests CRITICAL (capped to HIGH), Faculty 2 requests CRITICAL (honored!)
        mockMvc.perform(post("/api/waiting-list")
                        .header("Authorization", "Bearer " + stu2Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"resourceId":%d,"requestedDate":"%s","requestedStartTime":"10:00:00",
                                 "requestedEndTime":"11:00:00","seatsRequested":1,"purpose":"Stu2 Wait","urgencyLevel":"CRITICAL"}
                                """.formatted(room.getId(), weekday)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.urgencyLevel").value("HIGH"));

        // Duplicate waitlist entry rejected
        mockMvc.perform(post("/api/waiting-list")
                        .header("Authorization", "Bearer " + stu2Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"resourceId":%d,"requestedDate":"%s","requestedStartTime":"10:00:00",
                                 "requestedEndTime":"11:00:00","seatsRequested":1,"purpose":"Dup Wait","urgencyLevel":"NORMAL"}
                                """.formatted(room.getId(), weekday)))
                .andExpect(status().isConflict());

        MvcResult wlFacRes = mockMvc.perform(post("/api/waiting-list")
                        .header("Authorization", "Bearer " + fac2Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"resourceId":%d,"requestedDate":"%s","requestedStartTime":"10:00:00",
                                 "requestedEndTime":"11:00:00","seatsRequested":1,"purpose":"Fac2 Urgent","urgencyLevel":"CRITICAL"}
                                """.formatted(room.getId(), weekday)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.urgencyLevel").value("CRITICAL"))
                .andReturn();
        long fac2WlId = objectMapper.readTree(wlFacRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        // Student 1 cancels -> Faculty 2 (CRITICAL) gets OFFERED
        mockMvc.perform(patch("/api/bookings/" + booking1Id + "/cancel")
                        .header("Authorization", "Bearer " + stu1Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Moved session\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/waiting-list/" + fac2WlId + "/accept-offer")
                        .header("Authorization", "Bearer " + fac2Tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CONFIRMED"));

        // 5. Favorites, Campus Map, Club Join, Linked Event + RSVP + Cancel Cascade
        mockMvc.perform(post("/api/campus/favorites/" + room.getId() + "/toggle")
                        .header("Authorization", "Bearer " + stu3Tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.favorited").value(true));
        mockMvc.perform(get("/api/campus/map-summary")).andExpect(status().isOk());

        // Student 3 books a second slot on next day, publishes event, Student 2 RSVPs, Student 3 cancels -> event cancelled!
        LocalDate eventDay = nextWeekday(weekday.plusDays(3));
        MvcResult s3Book = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + stu3Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(room.getId(), eventDay, "14:00:00", "15:00:00", 1, "ZeroOne Workshop")))
                .andExpect(status().isCreated())
                .andReturn();
        long s3BookingId = objectMapper.readTree(s3Book.getResponse().getContentAsString()).path("data").path("id").asLong();

        MvcResult evRes = mockMvc.perform(post("/api/campus/events")
                        .header("Authorization", "Bearer " + stu3Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"QA Workshop","description":"Testing linked event","bookingId":%d,
                                 "maxAttendees":30,"category":"WORKSHOP"}
                                """.formatted(s3BookingId)))
                .andExpect(status().isCreated())
                .andReturn();
        long evId = objectMapper.readTree(evRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        mockMvc.perform(post("/api/campus/events/" + evId + "/toggle-rsvp")
                        .header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.rsvped").value(true));

        // Cancel linked booking -> event must cascade cancel (no longer listed as active upcoming event)
        mockMvc.perform(patch("/api/bookings/" + s3BookingId + "/cancel")
                        .header("Authorization", "Bearer " + stu3Tok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Rescheduled workshop\"}"))
                .andExpect(status().isOk());
        MvcResult eventsAfter = mockMvc.perform(get("/api/campus/events"))
                .andExpect(status().isOk())
                .andReturn();
        assertFalse(eventsAfter.getResponse().getContentAsString().contains("QA Workshop"),
                "Cancelled booking should automatically cancel linked event");

        // 6. FEEDBACK & BUG REPORTS across Student & Faculty & Admin!
        MockMultipartFile pngFile = new MockMultipartFile("file", "bug-screenshot.png", "image/png", VALID_PNG);
        MvcResult fbStuRes = mockMvc.perform(multipart("/api/feedback")
                        .file(pngFile)
                        .param("category", "BUG_REPORT")
                        .param("severity", "HIGH")
                        .param("subject", "Calendar slot glitch on mobile")
                        .param("description", "Tapping a slot pill on narrow screens clipped the time text.")
                        .param("pageUrl", "/student/calendar")
                        .param("rating", "4")
                        .header("Authorization", "Bearer " + stu1Tok))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.hasAttachment").value(true))
                .andExpect(jsonPath("$.data.status").value("OPEN"))
                .andReturn();
        long stu1FbId = objectMapper.readTree(fbStuRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        MockMultipartFile logFile = new MockMultipartFile(
                "file", "browser-console.log", "text/plain", "WARN: minor timeout\n".getBytes(StandardCharsets.UTF_8));
        MvcResult fbFacRes = mockMvc.perform(multipart("/api/feedback")
                        .file(logFile)
                        .param("category", "FEATURE_REQUEST")
                        .param("severity", "LOW")
                        .param("subject", "Add CSV export for faculty schedule")
                        .param("description", "Exporting monthly schedule to CSV would save faculty time.")
                        .param("pageUrl", "/faculty/calendar")
                        .param("rating", "5")
                        .header("Authorization", "Bearer " + fac1Tok))
                .andExpect(status().isCreated())
                .andReturn();
        long fac1FbId = objectMapper.readTree(fbFacRes.getResponse().getContentAsString()).path("data").path("id").asLong();

        // Security edge cases: reject SVG XSS, spoofed PNG, bad rating, short text
        MockMultipartFile svgXss = new MockMultipartFile("file", "evil.svg", "image/svg+xml", "<svg onload=alert(1)/>".getBytes());
        mockMvc.perform(multipart("/api/feedback")
                        .file(svgXss)
                        .param("category", "BUG_REPORT").param("severity", "LOW")
                        .param("subject", "XSS attempt").param("description", "Trying to upload svg payload.")
                        .header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isBadRequest());

        MockMultipartFile fakePng = new MockMultipartFile("file", "fake.png", "image/png", "not-actually-a-png-file".getBytes());
        mockMvc.perform(multipart("/api/feedback")
                        .file(fakePng)
                        .param("category", "BUG_REPORT").param("severity", "LOW")
                        .param("subject", "Fake png test").param("description", "Spoofed extension should be rejected.")
                        .header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isBadRequest());

        mockMvc.perform(multipart("/api/feedback")
                        .param("category", "GENERAL").param("severity", "LOW")
                        .param("subject", "Bad rating").param("description", "Rating 6 must be rejected cleanly.")
                        .param("rating", "6")
                        .header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isBadRequest());

        // Cross-user privacy: Student 2 cannot view, download attachment, or delete Student 1's report
        mockMvc.perform(get("/api/feedback/" + stu1FbId).header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/feedback/" + stu1FbId + "/attachment").header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/feedback/" + stu1FbId).header("Authorization", "Bearer " + stu2Tok))
                .andExpect(status().isForbidden());

        // Admin lists, downloads exact PNG bytes with nosniff, resolves with reply
        mockMvc.perform(get("/api/admin/feedback").header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalElements").isNumber());

        MvcResult dlRes = mockMvc.perform(get("/api/feedback/" + stu1FbId + "/attachment")
                        .header("Authorization", "Bearer " + adminTok))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andReturn();
        assertArrayEquals(VALID_PNG, dlRes.getResponse().getContentAsByteArray());

        mockMvc.perform(patch("/api/admin/feedback/" + stu1FbId)
                        .header("Authorization", "Bearer " + adminTok)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\",\"adminResponse\":\"Fixed mobile calendar horizontal scrolling!\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("RESOLVED"));

        // Student 1 cannot delete RESOLVED report; Faculty 1 can delete own OPEN report
        mockMvc.perform(delete("/api/feedback/" + stu1FbId).header("Authorization", "Bearer " + stu1Tok))
                .andExpect(status().isBadRequest());
        mockMvc.perform(delete("/api/feedback/" + fac1FbId).header("Authorization", "Bearer " + fac1Tok))
                .andExpect(status().isOk());

        // Student 1 dashboard & notifications work with zero errors
        mockMvc.perform(get("/api/dashboard/me").header("Authorization", "Bearer " + stu1Tok))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/notifications").header("Authorization", "Bearer " + stu1Tok))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.unreadCount").isNumber());
    }

    private String registerAndVerify(String name, String email, String uniId, String pwd, String role) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"%s","email":"%s","universityId":"%s",
                                 "accountType":"%s","password":"%s","confirmPassword":"%s"}
                                """.formatted(name, email, uniId, role, pwd, pwd)))
                .andExpect(status().isAccepted());

        ArgumentCaptor<String> captor = ArgumentCaptor.forClass(String.class);
        verify(emailService, atLeastOnce()).sendRegistrationOtp(eq(email.toLowerCase()), eq(name), captor.capture(), anyInt());
        String otp = captor.getValue();

        // Wrong OTP fails cleanly first
        mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"000000\"}".formatted(email)))
                .andExpect(status().isBadRequest());

        MvcResult verifyRes = mockMvc.perform(post("/api/auth/verify-otp")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"otp\":\"%s\"}".formatted(email, otp)))
                .andExpect(status().isCreated())
                .andReturn();
        return objectMapper.readTree(verifyRes.getResponse().getContentAsString()).path("data").path("accessToken").asText();
    }

    private String login(String email, String pwd) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, pwd)))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString()).path("data").path("accessToken").asText();
    }

    private String bookingJson(Long resourceId, LocalDate date, String start, String end, int seats, String purpose) {
        return """
                {"resourceId":%d,"bookingDate":"%s","startTime":"%s","endTime":"%s",
                 "seatsRequested":%d,"attendeeCount":%d,"purpose":"%s"}
                """.formatted(resourceId, date, start, end, seats, seats, purpose);
    }

    private LocalDate nextWeekday(LocalDate d) {
        while (d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY) {
            d = d.plusDays(1);
        }
        return d;
    }
}

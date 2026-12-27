package com.slotsync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.entity.RefreshToken;
import com.slotsync.entity.Role;
import com.slotsync.entity.User;
import com.slotsync.repository.RefreshTokenRepository;
import com.slotsync.repository.UserRepository;
import com.slotsync.service.AuthService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SessionLifecycleTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private RefreshTokenRepository refreshTokenRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void loginReturnsSessionBoundsAndCookieMaxAgeMatchesAbsoluteTimeout() throws Exception {
        User u = createUser();
        MvcResult res = login(u.getEmail());

        JsonNode data = objectMapper.readTree(res.getResponse().getContentAsString()).path("data");
        assertEquals(900L, data.path("idleTimeoutSeconds").asLong());
        assertEquals(28800L, data.path("absoluteTimeoutSeconds").asLong());
        assertFalse(data.path("absoluteExpiresAt").asText().isBlank());

        String setCookie = res.getResponse().getHeader("Set-Cookie");
        assertNotNull(setCookie);
        assertTrue(setCookie.contains("Max-Age=28800"), "Cookie Max-Age should match 8h cap, got: " + setCookie);
    }

    @Test
    void idleTimeoutRevokesFamilyReturnsCodeAndClearsCookie() throws Exception {
        User u = createUser();
        MvcResult loginRes = login(u.getEmail());
        Cookie cookie = loginRes.getResponse().getCookie("slotsync_refresh");
        assertNotNull(cookie);

        // Simulate 16 minutes of inactivity in DB
        RefreshToken rt = refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(cookie.getValue())).orElseThrow();
        rt.setLastActivityAt(Instant.now().minus(16, ChronoUnit.MINUTES));
        refreshTokenRepository.saveAndFlush(rt);

        MvcResult refRes = mockMvc.perform(post("/api/auth/refresh").cookie(cookie))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("SESSION_IDLE_EXPIRED"))
                .andReturn();

        String cleared = refRes.getResponse().getHeader("Set-Cookie");
        assertNotNull(cleared);
        assertTrue(cleared.contains("Max-Age=0"), "Expired refresh must clear cookie, got: " + cleared);
        assertTrue(refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(cookie.getValue())).orElseThrow().isRevoked());
    }

    @Test
    void absoluteMaxTimeoutEnforcedEvenWhenRecentlyActiveAndPreservedAcrossRotation() throws Exception {
        User u = createUser();
        MvcResult loginRes = login(u.getEmail());
        Cookie initialCookie = loginRes.getResponse().getCookie("slotsync_refresh");
        assertNotNull(initialCookie);

        Instant originalAbs = refreshTokenRepository
                .findByTokenHash(AuthService.sha256Hex(initialCookie.getValue()))
                .orElseThrow().getAbsoluteExpiresAt();

        // Rotate once -> absoluteExpiresAt must NOT extend forward
        MvcResult rotatedRes = mockMvc.perform(post("/api/auth/refresh").cookie(initialCookie))
                .andExpect(status().isOk())
                .andReturn();
        Cookie rotatedCookie = rotatedRes.getResponse().getCookie("slotsync_refresh");
        assertNotNull(rotatedCookie);

        RefreshToken rotated = refreshTokenRepository
                .findByTokenHash(AuthService.sha256Hex(rotatedCookie.getValue())).orElseThrow();
        assertEquals(originalAbs.truncatedTo(ChronoUnit.SECONDS), rotated.getAbsoluteExpiresAt().truncatedTo(ChronoUnit.SECONDS));

        // Force absolute deadline into past while keeping lastActivityAt = now
        rotated.setLastActivityAt(Instant.now());
        rotated.setAbsoluteExpiresAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        refreshTokenRepository.saveAndFlush(rotated);

        MvcResult expiredRes = mockMvc.perform(post("/api/auth/refresh").cookie(rotatedCookie))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("SESSION_ABSOLUTE_EXPIRED"))
                .andReturn();
        assertTrue(expiredRes.getResponse().getHeader("Set-Cookie").contains("Max-Age=0"));
    }

    @Test
    void heartbeatExtendsActivityAndRejectsIdleExpiredOrUnauthenticated() throws Exception {
        User u = createUser();
        MvcResult loginRes = login(u.getEmail());
        String token = objectMapper.readTree(loginRes.getResponse().getContentAsString()).path("data").path("accessToken").asText();
        Cookie cookie = loginRes.getResponse().getCookie("slotsync_refresh");

        // Unauthenticated rejected
        mockMvc.perform(post("/api/auth/heartbeat"))
                .andExpect(status().isUnauthorized());

        // Active heartbeat updates lastActivityAt
        Instant oldActivity = Instant.now().minus(10, ChronoUnit.MINUTES);
        RefreshToken rt = refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(cookie.getValue())).orElseThrow();
        rt.setLastActivityAt(oldActivity);
        refreshTokenRepository.saveAndFlush(rt);

        mockMvc.perform(post("/api/auth/heartbeat")
                        .header("Authorization", "Bearer " + token)
                        .cookie(cookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.idleTimeoutSeconds").value(900));

        RefreshToken after = refreshTokenRepository.findByTokenHash(AuthService.sha256Hex(cookie.getValue())).orElseThrow();
        assertTrue(after.getLastActivityAt().isAfter(oldActivity.plus(5, ChronoUnit.MINUTES)));

        // Heartbeat on idle-expired token returns 401 SESSION_IDLE_EXPIRED
        after.setLastActivityAt(Instant.now().minus(16, ChronoUnit.MINUTES));
        refreshTokenRepository.saveAndFlush(after);

        mockMvc.perform(post("/api/auth/heartbeat")
                        .header("Authorization", "Bearer " + token)
                        .cookie(cookie))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error.code").value("SESSION_IDLE_EXPIRED"));
    }

    private User createUser() {
        String sfx = UUID.randomUUID().toString().substring(0, 6);
        return userRepository.save(User.builder()
                .fullName("Session User " + sfx)
                .email("sess-" + sfx + "@klu.edu")
                .universityId("SES-" + sfx)
                .passwordHash(passwordEncoder.encode("StrongPass@2026!"))
                .role(Role.STUDENT)
                .active(true)
                .emailVerified(true)
                .build());
    }

    private MvcResult login(String email) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"%s\",\"password\":\"StrongPass@2026!\"}".formatted(email)))
                .andExpect(status().isOk())
                .andReturn();
    }
}

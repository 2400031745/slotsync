package com.slotsync.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

import java.util.Arrays;
import java.util.List;

@Configuration
@ConfigurationProperties(prefix = "slotsync")
@Data
public class SlotSyncProperties {

    private Jwt jwt = new Jwt();
    private Cookie cookie = new Cookie();
    private Cors cors = new Cors();
    private Security security = new Security();
    private Waitlist waitlist = new Waitlist();
    private Booking booking = new Booking();
    private Upload upload = new Upload();
    private Seed seed = new Seed();
    private Mail mail = new Mail();

    @Data
    public static class Jwt {
        private String secret = "";
        private long accessExpirationMs = 900_000L;
        private long refreshExpirationMs = 28_800_000L;
        private long idleTimeoutMs = 900_000L; // 15 min inactivity timeout
        private long absoluteTimeoutMs = 28_800_000L; // 8 hour max session lifetime
        private String issuer = "slotsync-api";
        private boolean allowEphemeralDevSecret = false;
    }

    @Data
    public static class Cookie {
        private String name = "slotsync_refresh";
        private boolean secure = false;
        private String sameSite = "Lax";
        private String path = "/api/auth";
    }

    @Data
    public static class Cors {
        private String allowedOrigins = "http://localhost:3000";

        public List<String> getAllowedOriginList() {
            return Arrays.stream(allowedOrigins.split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
        }
    }

    @Data
    public static class Security {
        private int authRateLimitMaxAttempts = 15;
        private int authRateLimitWindowSeconds = 60;
    }

    @Data
    public static class Waitlist {
        private int offerExpiryMinutes = 15;
    }

    @Data
    public static class Booking {
        private int reminderMinutes = 30;
    }

    @Data
    public static class Upload {
        private String dir = "uploads";
    }

    @Data
    public static class Seed {
        private boolean enabled = false;
        private String devEmail = "";
        private String devName = "SlotSync Web Developer";
        private String devPassword = "";
        private String adminEmail = "";
        private String adminName = "SlotSync Administrator";
        private String adminPassword = "";
        private String demoPassword = "";
    }

    @Data
    public static class Mail {
        private String from = "";
        private String senderName = "SlotSync · KL University";
        private int otpExpiryMinutes = 10;
        private int otpResendCooldownSeconds = 60;
        private String brevoApiKey = "";
        private String brevoApiUrl = "https://api.brevo.com/v3/smtp/email";
    }
}

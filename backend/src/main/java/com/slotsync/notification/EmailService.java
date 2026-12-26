package com.slotsync.notification;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.config.SlotSyncProperties;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;
    private final SlotSyncProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    private volatile String lastDeliveryStatus = "NONE";
    private volatile String lastDeliveryError = "";
    private volatile String lastDeliveryAt = "";

    public EmailService(JavaMailSender mailSender, SlotSyncProperties properties, ObjectMapper objectMapper) {
        this.mailSender = mailSender;
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(8))
                .build();
    }

    public boolean isBrevoConfigured() {
        String key = properties.getMail().getBrevoApiKey();
        return key != null
                && !key.isBlank()
                && !key.contains("CHANGE_ME");
    }

    public boolean isSmtpConfigured() {
        return mailPassword != null
                && !mailPassword.isBlank()
                && !mailPassword.contains("CHANGE_ME");
    }

    public boolean isEmailConfigured() {
        return isBrevoConfigured() || isSmtpConfigured();
    }

    public String getDeliveryProvider() {
        if (isBrevoConfigured()) return "BREVO_HTTPS";
        if (isSmtpConfigured()) return "SMTP";
        return "NOT_CONFIGURED";
    }

    public String getSenderAddress() {
        String configuredFrom = properties.getMail().getFrom();
        if (configuredFrom != null && !configuredFrom.isBlank()) {
            return configuredFrom.trim();
        }
        return mailUsername != null ? mailUsername.trim() : "";
    }

    public String getMaskedSenderAddress() {
        String addr = getSenderAddress();
        if (addr.isBlank()) return "Not configured";
        int at = addr.indexOf('@');
        if (at <= 0) return "Configured (hidden)";
        String local = addr.substring(0, at);
        String domain = addr.substring(at);
        String prefix = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return prefix + "***" + domain;
    }

    public String getLastDeliveryStatus() {
        return lastDeliveryStatus;
    }

    public String getLastDeliveryError() {
        return lastDeliveryError;
    }

    public String getLastDeliveryAt() {
        return lastDeliveryAt;
    }

    private void recordOutcome(String status, String error) {
        this.lastDeliveryStatus = status;
        this.lastDeliveryError = error == null ? "" : error;
        this.lastDeliveryAt = java.time.Instant.now().toString();
    }

    public record MailResult(boolean sent, String deliveryMode, String note) {}

    public MailResult sendRegistrationOtp(String recipientEmail, String recipientName, String otp, int expiryMinutes) {
        String subject = "SlotSync · KL University — Your Email Verification Code";
        String html = buildOtpHtml(
                recipientName,
                "Verify Your SlotSync Account",
                "Use the 6-digit verification code below to complete your registration at SlotSync (KL University, Green Fields, Vaddeswaram).",
                otp,
                expiryMinutes,
                "If you did not initiate this signup, you can safely ignore this email."
        );
        return sendHtml(recipientEmail, subject, html, "Registration OTP");
    }

    public MailResult sendPasswordResetOtp(String recipientEmail, String otp, int expiryMinutes) {
        String subject = "SlotSync · KL University — Password Reset Verification Code";
        String html = buildOtpHtml(
                "KL Campus Member",
                "Password Reset Code",
                "Enter the 6-digit verification code below to securely reset your SlotSync password.",
                otp,
                expiryMinutes,
                "Never share this code with anyone. SlotSync staff will never ask for your OTP."
        );
        return sendHtml(recipientEmail, subject, html, "Password reset OTP");
    }

    public void sendWelcomeEmail(String recipientEmail, String recipientName, String role) {
        if (!isEmailConfigured()) return;
        String subject = "Welcome to SlotSync · KL University Green Fields";
        String html = """
            <div style="font-family:'Helvetica Neue',Arial,sans-serif;background:#F5F9FF;padding:32px;color:#08172E;">
              <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:24px;border:1px solid #DCEBFF;overflow:hidden;box-shadow:0 18px 40px -20px rgba(0,71,171,0.22);">
                <div style="background:linear-gradient(135deg,#002D72,#0047AB,#1462E8);padding:26px 32px;color:#FFFFFF;">
                  <div style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">Slot<span style="color:#24F08E;">Sync</span> · KL University</div>
                  <div style="font-size:12px;color:#DCEBFF;margin-top:4px;">Green Fields, Vaddeswaram · Vijayawada</div>
                </div>
                <div style="padding:32px;">
                  <h2 style="margin:0 0 12px;font-size:22px;color:#08172E;">Welcome aboard, %s!</h2>
                  <p style="font-size:14px;line-height:1.6;color:#475569;">Your <strong>%s</strong> account is now verified and active. You can reserve C-Block CODE labs, R&D research centers, Peacock / Rose / Jasmine Halls, Central Library pods, Open Air Theatre, and AV kits.</p>
                </div>
              </div>
            </div>
            """.formatted(escapeHtml(recipientName), escapeHtml(role));
        sendHtml(recipientEmail, subject, html, "Welcome email");
    }

    private MailResult sendHtml(String to, String subject, String html, String label) {
        if (isBrevoConfigured()) {
            return sendViaBrevoHttps(to, subject, html, label);
        }
        if (isSmtpConfigured()) {
            return sendViaSmtp(to, subject, html, label);
        }
        log.warn("No email delivery provider configured; {} could not be sent.", label);
        recordOutcome("NOT_CONFIGURED", "Neither BREVO_API_KEY nor MAIL_PASSWORD is configured.");
        return new MailResult(
                false,
                "EMAIL_NOT_CONFIGURED",
                "Verification email delivery is temporarily unavailable. Please try again later or contact the administrator."
        );
    }

    private MailResult sendViaBrevoHttps(String to, String subject, String html, String label) {
        String sender = getSenderAddress();
        if (sender.isBlank()) {
            log.error("BREVO_API_KEY is set, but MAIL_FROM / MAIL_USERNAME is empty; cannot send {}.", label);
            recordOutcome("BREVO_MISSING_SENDER", "BREVO_API_KEY is set, but MAIL_FROM / MAIL_USERNAME is blank.");
            return new MailResult(
                    false,
                    "EMAIL_NOT_CONFIGURED",
                    "Verification email service is temporarily unavailable. Please try again later."
            );
        }

        try {
            Map<String, Object> payload = Map.of(
                    "sender", Map.of(
                            "name", properties.getMail().getSenderName(),
                            "email", sender
                    ),
                    "to", List.of(Map.of("email", to)),
                    "subject", subject,
                    "htmlContent", html
            );
            String json = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(properties.getMail().getBrevoApiUrl()))
                    .timeout(Duration.ofSeconds(12))
                    .header("api-key", properties.getMail().getBrevoApiKey().trim())
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            int status = response.statusCode();
            if (status >= 200 && status < 300) {
                log.info("Sent {} via Brevo HTTPS API (status {}) to {}", label, status, to);
                recordOutcome("BREVO_HTTP_" + status, "");
                return new MailResult(true, "BREVO_HTTPS",
                        "Verification code sent to " + to + ". Please check your inbox and spam folder.");
            }
            String errBody = response.body() != null ? response.body() : "";
            if (errBody.length() > 240) errBody = errBody.substring(0, 240);
            // Strip any accidental key echo
            String keyVal = properties.getMail().getBrevoApiKey();
            if (keyVal != null && !keyVal.isBlank()) errBody = errBody.replace(keyVal.trim(), "[REDACTED]");
            log.error("Brevo HTTPS API rejected {} (status {}): {}", label, status, errBody);
            recordOutcome("BREVO_HTTP_" + status, errBody);
            return new MailResult(false, "EMAIL_ERROR",
                    "We could not deliver your verification code right now. Please try again in a moment.");
        } catch (Exception ex) {
            log.error("Failed sending {} via Brevo HTTPS API: {}", label, ex.getMessage());
            recordOutcome("BREVO_EXCEPTION", ex.getClass().getSimpleName() + ": " + safeMsg(ex.getMessage()));
            return new MailResult(false, "EMAIL_ERROR",
                    "We could not deliver your verification code right now. Please try again in a moment.");
        }
    }

    private MailResult sendViaSmtp(String to, String subject, String html, String label) {
        String sender = getSenderAddress();
        try {
            MimeMessage msg = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(msg, true, StandardCharsets.UTF_8.name());
            helper.setFrom(new InternetAddress(sender, properties.getMail().getSenderName()));
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(msg);
            log.info("Sent {} via SMTP to {}", label, to);
            recordOutcome("SMTP_OK", "");
            return new MailResult(true, "SMTP",
                    "Verification code sent to " + to + ". Please check your inbox and spam folder.");
        } catch (Exception ex) {
            log.error("Failed sending {} via SMTP ({}): {} (Hint: Railway Free/Trial/Hobby blocks outbound SMTP ports 25/465/587 — set BREVO_API_KEY to use HTTPS port 443.)",
                    label, ex.getClass().getSimpleName(), ex.getMessage());
            recordOutcome("SMTP_FAILED", ex.getClass().getSimpleName() + ": " + safeMsg(ex.getMessage())
                    + " — Railway Free/Trial/Hobby blocks SMTP 587; set BREVO_API_KEY (xkeysib-...) in Railway Variables.");
            return new MailResult(false, "EMAIL_ERROR",
                    "We could not deliver your verification code right now. Please try again in a moment.");
        }
    }

    private String safeMsg(String msg) {
        if (msg == null) return "";
        String trimmed = msg.length() > 200 ? msg.substring(0, 200) : msg;
        if (mailPassword != null && !mailPassword.isBlank()) {
            trimmed = trimmed.replace(mailPassword, "[REDACTED]");
        }
        String key = properties.getMail().getBrevoApiKey();
        if (key != null && !key.isBlank()) {
            trimmed = trimmed.replace(key.trim(), "[REDACTED]");
        }
        return trimmed;
    }

    private String buildOtpHtml(String name, String heading, String intro, String otp, int expiryMinutes, String footerNote) {
        return """
            <div style="font-family:'Helvetica Neue',Arial,sans-serif;background:#F5F9FF;padding:36px 18px;color:#08172E;">
              <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:24px;border:1px solid #DCEBFF;overflow:hidden;box-shadow:0 20px 50px -22px rgba(0,71,171,0.24);">
                <div style="background:linear-gradient(135deg,#002D72 0%%,#0047AB 55%%,#1462E8 100%%);padding:26px 32px;color:#FFFFFF;">
                  <div style="font-size:21px;font-weight:800;letter-spacing:-0.02em;">Slot<span style="color:#24F08E;">Sync</span> · KL University</div>
                  <div style="font-size:12px;color:#DCEBFF;margin-top:4px;">Green Fields, Vaddeswaram · Smart Campus Resource Platform</div>
                </div>
                <div style="padding:32px;">
                  <p style="margin:0 0 6px;font-size:13px;color:#64748B;">Hello %s,</p>
                  <h2 style="margin:0 0 12px;font-size:22px;color:#08172E;">%s</h2>
                  <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">%s</p>
                  <div style="background:linear-gradient(145deg,#EEF4FF,#F3FFF9);border:2px solid #0047AB;border-radius:18px;padding:20px;text-align:center;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:0.14em;color:#0047AB;text-transform:uppercase;margin-bottom:8px;">Verification OTP</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:34px;font-weight:800;letter-spacing:0.28em;color:#002D72;">%s</div>
                    <div style="font-size:12px;color:#009E56;font-weight:600;margin-top:8px;">Expires in %d minutes</div>
                  </div>
                  <p style="margin:22px 0 0;font-size:12px;line-height:1.5;color:#64748B;">%s</p>
                </div>
                <div style="background:#F5F9FF;padding:16px 32px;font-size:11px;color:#64748B;border-top:1px solid #E3ECFA;">
                  Sent via SlotSync Automated Verification · Do not reply to this automated email.
                </div>
              </div>
            </div>
            """.formatted(
                escapeHtml(name),
                escapeHtml(heading),
                escapeHtml(intro),
                escapeHtml(otp),
                expiryMinutes,
                escapeHtml(footerNote)
        );
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}

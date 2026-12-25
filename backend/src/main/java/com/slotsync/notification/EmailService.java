package com.slotsync.notification;

import com.slotsync.config.SlotSyncProperties;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

@Service
@Slf4j
public class EmailService {

    private final JavaMailSender mailSender;
    private final SlotSyncProperties properties;

    @Value("${spring.mail.password:}")
    private String mailPassword;

    public EmailService(JavaMailSender mailSender, SlotSyncProperties properties) {
        this.mailSender = mailSender;
        this.properties = properties;
    }

    public boolean isSmtpConfigured() {
        return mailPassword != null
                && !mailPassword.isBlank()
                && !mailPassword.contains("CHANGE_ME");
    }

    public String getSenderAddress() {
        return properties.getMail().getFrom();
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
        if (!isSmtpConfigured()) return;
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
        if (!isSmtpConfigured()) {
            log.warn("SMTP password not configured for {}; {} could not be delivered via Gmail SMTP.", getSenderAddress(), label);
            return new MailResult(
                    false,
                    "SMTP_NOT_CONFIGURED",
                    "Gmail App Password (MAIL_PASSWORD) is not set in .env yet for " + getSenderAddress()
                            + ". Add your 16-character Google App Password and restart the backend to deliver real emails."
            );
        }

        try {
            MimeMessage msg = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(msg, true, StandardCharsets.UTF_8.name());
            helper.setFrom(new InternetAddress(getSenderAddress(), properties.getMail().getSenderName()));
            helper.setTo(to);
            helper.setSubject(subject);
            helper.setText(html, true);
            mailSender.send(msg);
            log.info("Sent {} email from {} to {}", label, getSenderAddress(), to);
            return new MailResult(true, "SMTP", "Verification code sent from " + getSenderAddress() + " to " + to + ".");
        } catch (Exception ex) {
            log.error("Failed sending {} via Gmail SMTP from {}: {}", label, getSenderAddress(), ex.getMessage());
            return new MailResult(
                    false,
                    "SMTP_ERROR",
                    "SMTP delivery failed (" + ex.getClass().getSimpleName() + "). Verify MAIL_PASSWORD is a valid Gmail App Password for " + getSenderAddress() + "."
            );
        }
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
                  Sent via SlotSync Automated Verification (%s) · Do not reply to this automated email.
                </div>
              </div>
            </div>
            """.formatted(
                escapeHtml(name),
                escapeHtml(heading),
                escapeHtml(intro),
                escapeHtml(otp),
                expiryMinutes,
                escapeHtml(footerNote),
                escapeHtml(getSenderAddress())
        );
    }

    private String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}

package com.slotsync;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.slotsync.config.SlotSyncProperties;
import com.slotsync.notification.EmailService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class EmailServiceTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void maskedSenderAndUnconfiguredMessageNeverLeakSecrets() {
        SlotSyncProperties props = new SlotSyncProperties();
        props.getMail().setFrom("privateuser@gmail.com");
        EmailService service = new EmailService(mock(JavaMailSender.class), props, objectMapper);
        ReflectionTestUtils.setField(service, "mailPassword", "");
        ReflectionTestUtils.setField(service, "mailUsername", "privateuser@gmail.com");

        assertFalse(service.isEmailConfigured());
        assertEquals("NOT_CONFIGURED", service.getDeliveryProvider());
        assertEquals("pr***@gmail.com", service.getMaskedSenderAddress());

        EmailService.MailResult res = service.sendRegistrationOtp("student@klu.edu", "Student", "123456", 10);
        assertFalse(res.sent());
        assertEquals("EMAIL_NOT_CONFIGURED", res.deliveryMode());
        assertFalse(res.note().contains("privateuser@gmail.com"));
        assertFalse(res.note().contains("MAIL_PASSWORD"));
        assertFalse(res.note().contains(".env"));
    }

    @Test
    void brevoApiDeliverySendsPayloadWithoutSenderInHtmlFooter() throws Exception {
        AtomicReference<String> capturedKey = new AtomicReference<>();
        AtomicReference<String> capturedBody = new AtomicReference<>();

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v3/smtp/email", exchange -> {
            capturedKey.set(exchange.getRequestHeaders().getFirst("api-key"));
            capturedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] resp = "{\"messageId\":\"ok-123\"}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(201, resp.length);
            exchange.getResponseBody().write(resp);
            exchange.close();
        });
        server.start();
        try {
            SlotSyncProperties props = new SlotSyncProperties();
            props.getMail().setFrom("privateuser@gmail.com");
            props.getMail().setSenderName("SlotSync · KL University");
            props.getMail().setBrevoApiKey("test-brevo-key");
            props.getMail().setBrevoApiUrl("http://127.0.0.1:" + server.getAddress().getPort() + "/v3/smtp/email");

            EmailService service = new EmailService(mock(JavaMailSender.class), props, objectMapper);
            assertTrue(service.isEmailConfigured());
            assertTrue(service.isBrevoConfigured());
            assertEquals("BREVO_HTTPS", service.getDeliveryProvider());

            EmailService.MailResult res = service.sendRegistrationOtp("dest@klu.edu", "Asha", "654321", 10);
            assertTrue(res.sent());
            assertEquals("BREVO_HTTPS", res.deliveryMode());
            assertEquals("test-brevo-key", capturedKey.get());
            assertTrue(capturedBody.get().contains("654321"));
            assertTrue(capturedBody.get().contains("\"dest@klu.edu\""));
            // HTML body must NOT contain the sender address (only JSON sender.email holds it)
            String htmlContent = objectMapper.readTree(capturedBody.get()).get("htmlContent").asText();
            assertFalse(htmlContent.contains("privateuser@gmail.com"));
            assertFalse(res.note().contains("privateuser@gmail.com"));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void brevoErrorNeverLeaksKeyOrSenderEmail() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v3/smtp/email", exchange -> {
            byte[] resp = "{\"message\":\"unauthorized\"}".getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(401, resp.length);
            exchange.getResponseBody().write(resp);
            exchange.close();
        });
        server.start();
        try {
            SlotSyncProperties props = new SlotSyncProperties();
            props.getMail().setFrom("privateuser@gmail.com");
            props.getMail().setBrevoApiKey("super-secret-key");
            props.getMail().setBrevoApiUrl("http://127.0.0.1:" + server.getAddress().getPort() + "/v3/smtp/email");

            EmailService service = new EmailService(mock(JavaMailSender.class), props, objectMapper);
            EmailService.MailResult res = service.sendRegistrationOtp("dest@klu.edu", "Asha", "654321", 10);

            assertFalse(res.sent());
            assertEquals("EMAIL_ERROR", res.deliveryMode());
            assertFalse(res.note().contains("privateuser@gmail.com"));
            assertFalse(res.note().contains("super-secret-key"));
            assertFalse(res.note().contains("MAIL_PASSWORD"));
        } finally {
            server.stop(0);
        }
    }
}

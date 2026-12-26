package com.slotsync.service;

import com.slotsync.dto.feedback.FeedbackDtos.FeedbackDto;
import com.slotsync.dto.feedback.FeedbackDtos.FeedbackPageDto;
import com.slotsync.dto.feedback.FeedbackDtos.UpdateFeedbackStatusRequest;
import com.slotsync.entity.*;
import com.slotsync.exception.BadRequestException;
import com.slotsync.exception.ResourceNotFoundException;
import com.slotsync.exception.SlotSyncException;
import org.springframework.http.HttpStatus;
import com.slotsync.notification.NotificationService;
import com.slotsync.repository.FeedbackAttachmentRepository;
import com.slotsync.repository.FeedbackReportRepository;
import com.slotsync.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class FeedbackService {

    private static final long MAX_FILE_BYTES = 5L * 1024L * 1024L; // 5 MB

    private static final Map<String, String> ALLOWED_EXTENSIONS = Map.of(
            "png", "image/png",
            "jpg", "image/jpeg",
            "jpeg", "image/jpeg",
            "webp", "image/webp",
            "gif", "image/gif",
            "pdf", "application/pdf",
            "txt", "text/plain; charset=UTF-8",
            "log", "text/plain; charset=UTF-8"
    );

    private static final Set<String> IMAGE_EXTENSIONS = Set.of("png", "jpg", "jpeg", "webp", "gif");

    private final FeedbackReportRepository reportRepository;
    private final FeedbackAttachmentRepository attachmentRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final AuditLogService auditLogService;

    public record AttachmentDownload(String filename, String contentType, boolean inlineImage, byte[] data) {}

    @Transactional
    public FeedbackDto submitFeedback(
            Long userId,
            FeedbackCategory category,
            FeedbackSeverity severity,
            String subject,
            String description,
            String pageUrl,
            Integer rating,
            MultipartFile file,
            String ipAddress
    ) {
        if (subject == null || subject.trim().length() < 3 || subject.trim().length() > 160) {
            throw new BadRequestException("Subject must be between 3 and 160 characters.");
        }
        if (description == null || description.trim().length() < 10 || description.trim().length() > 4000) {
            throw new BadRequestException("Description must be between 10 and 4000 characters.");
        }
        if (rating != null && (rating < 1 || rating > 5)) {
            throw new BadRequestException("Rating must be between 1 and 5.");
        }

        String safePageUrl = null;
        if (pageUrl != null && !pageUrl.isBlank()) {
            safePageUrl = pageUrl.trim();
            if (safePageUrl.length() > 300) {
                safePageUrl = safePageUrl.substring(0, 300);
            }
        }

        User user = userRepository.findWithDepartmentById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));

        FeedbackCategory finalCat = category != null ? category : FeedbackCategory.GENERAL;
        FeedbackSeverity finalSev = severity != null ? severity : FeedbackSeverity.MEDIUM;

        FeedbackReport report = FeedbackReport.builder()
                .user(user)
                .category(finalCat)
                .severity(finalSev)
                .subject(subject.trim())
                .description(description.trim())
                .pageUrl(safePageUrl)
                .rating(rating)
                .status(FeedbackStatus.OPEN)
                .hasAttachment(false)
                .build();

        byte[] validatedBytes = null;
        if (file != null && !file.isEmpty()) {
            if (file.getSize() > MAX_FILE_BYTES) {
                throw new BadRequestException("Attachment exceeds the maximum allowed size of 5 MB.");
            }
            String originalName = sanitizeFilename(file.getOriginalFilename());
            String ext = extractExtension(originalName);
            String canonicalContentType = ALLOWED_EXTENSIONS.get(ext);
            if (canonicalContentType == null) {
                throw new BadRequestException(
                        "Unsupported file type. Allowed: PNG, JPG, WEBP, GIF, PDF, TXT, LOG (max 5 MB).");
            }
            try {
                validatedBytes = file.getBytes();
            } catch (IOException ex) {
                throw new BadRequestException("Could not read uploaded file.");
            }
            if (validatedBytes.length == 0 || validatedBytes.length > MAX_FILE_BYTES) {
                throw new BadRequestException("Attachment is empty or exceeds 5 MB.");
            }
            validateFileSignature(ext, validatedBytes);

            report.setHasAttachment(true);
            report.setAttachmentFilename(originalName);
            report.setAttachmentContentType(canonicalContentType);
            report.setAttachmentSizeBytes((long) validatedBytes.length);
        }

        report = reportRepository.save(report);

        if (validatedBytes != null) {
            attachmentRepository.save(FeedbackAttachment.builder()
                    .feedbackId(report.getId())
                    .data(validatedBytes)
                    .build());
        }

        // Notify active ADMIN & DEV accounts
        List<User> staff = userRepository.findByRoleInAndActiveTrue(List.of(Role.ADMIN, Role.DEV));
        String title = "New " + finalCat.name().replace('_', ' ') + " (" + finalSev.name() + ")";
        String msg = user.getFullName() + " (" + user.getRole().name() + ") submitted: \"" + report.getSubject() + "\""
                + (report.isHasAttachment() ? " [with attachment]" : "");
        for (User s : staff) {
            if (!s.getId().equals(user.getId())) {
                notificationService.send(s, NotificationType.SYSTEM, title, msg, "FEEDBACK", report.getId());
            }
        }

        auditLogService.record(user, "FEEDBACK_SUBMITTED", "FEEDBACK", String.valueOf(report.getId()),
                finalCat + "/" + finalSev + ": " + report.getSubject()
                        + (report.isHasAttachment() ? " (file: " + report.getAttachmentFilename() + ")" : ""),
                ipAddress);

        return toDto(report);
    }

    @Transactional(readOnly = true)
    public FeedbackPageDto getMyFeedback(Long userId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 50);
        Page<FeedbackReport> result = reportRepository.findByUserIdOrderByCreatedAtDesc(
                userId, PageRequest.of(Math.max(page, 0), safeSize));
        List<FeedbackDto> content = result.getContent().stream().map(this::toDto).toList();
        return new FeedbackPageDto(
                content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages(),
                result.getContent().stream().filter(f -> f.getStatus() == FeedbackStatus.OPEN).count(),
                result.getContent().stream().filter(f -> f.getStatus() == FeedbackStatus.IN_REVIEW).count(),
                result.getContent().stream().filter(f -> f.getStatus() == FeedbackStatus.RESOLVED).count()
        );
    }

    @Transactional(readOnly = true)
    public FeedbackDto getById(Long id, Long actorId, Role actorRole) {
        FeedbackReport report = reportRepository.findWithUsersById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Feedback report not found."));
        enforceAccess(report, actorId, actorRole);
        return toDto(report);
    }

    @Transactional(readOnly = true)
    public AttachmentDownload getAttachment(Long id, Long actorId, Role actorRole) {
        FeedbackReport report = reportRepository.findWithUsersById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Feedback report not found."));
        enforceAccess(report, actorId, actorRole);
        if (!report.isHasAttachment()) {
            throw new ResourceNotFoundException("This feedback report has no attachment.");
        }
        FeedbackAttachment att = attachmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attachment data not found."));
        String ext = extractExtension(report.getAttachmentFilename());
        boolean inlineImage = IMAGE_EXTENSIONS.contains(ext);
        return new AttachmentDownload(
                report.getAttachmentFilename(),
                report.getAttachmentContentType(),
                inlineImage,
                att.getData()
        );
    }

    @Transactional
    public void deleteReport(Long id, Long actorId, Role actorRole, String ipAddress) {
        FeedbackReport report = reportRepository.findWithUsersById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Feedback report not found."));
        boolean isOwner = report.getUser().getId().equals(actorId);
        boolean isDev = actorRole == Role.DEV;
        if (!isOwner && !isDev) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You do not have permission to delete this feedback report.");
        }
        if (isOwner && !isDev && report.getStatus() != FeedbackStatus.OPEN) {
            throw new BadRequestException("Only OPEN reports can be deleted by the submitter.");
        }
        attachmentRepository.deleteById(id);
        reportRepository.delete(report);
        User actor = userRepository.findById(actorId).orElse(null);
        auditLogService.record(actor, "FEEDBACK_DELETED", "FEEDBACK", String.valueOf(id),
                "Deleted feedback report '" + report.getSubject() + "'", ipAddress);
    }

    @Transactional(readOnly = true)
    public FeedbackPageDto adminSearch(
            FeedbackStatus status,
            FeedbackCategory category,
            FeedbackSeverity severity,
            String search,
            int page,
            int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        String cleanedSearch = (search != null && !search.isBlank()) ? search.trim() : null;
        Page<FeedbackReport> result = reportRepository.searchReports(
                status, category, severity, cleanedSearch, PageRequest.of(Math.max(page, 0), safeSize));
        List<FeedbackDto> content = result.getContent().stream().map(this::toDto).toList();
        return new FeedbackPageDto(
                content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages(),
                reportRepository.countByStatus(FeedbackStatus.OPEN),
                reportRepository.countByStatus(FeedbackStatus.IN_REVIEW),
                reportRepository.countByStatus(FeedbackStatus.RESOLVED)
        );
    }

    @Transactional
    public FeedbackDto adminRespond(Long id, UpdateFeedbackStatusRequest req, Long staffId, String ipAddress) {
        FeedbackReport report = reportRepository.findWithUsersById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Feedback report not found."));
        User staff = userRepository.findWithDepartmentById(staffId)
                .orElseThrow(() -> new ResourceNotFoundException("Staff user not found."));

        report.setStatus(req.status());
        if (req.adminResponse() != null && !req.adminResponse().isBlank()) {
            report.setAdminResponse(req.adminResponse().trim());
        }
        report.setRespondedBy(staff);
        report.setRespondedAt(Instant.now());
        report = reportRepository.save(report);

        String message = "Status updated to " + req.status().name().replace('_', ' ')
                + " for \"" + report.getSubject() + "\"."
                + (report.getAdminResponse() != null && !report.getAdminResponse().isBlank()
                ? " Reply: " + report.getAdminResponse()
                : "");
        notificationService.send(report.getUser(), NotificationType.SYSTEM,
                "Feedback Update", message, "FEEDBACK", report.getId());

        auditLogService.record(staff, "FEEDBACK_UPDATED", "FEEDBACK", String.valueOf(report.getId()),
                "Status -> " + req.status(), ipAddress);
        return toDto(report);
    }

    private void enforceAccess(FeedbackReport report, Long actorId, Role actorRole) {
        boolean isOwner = report.getUser().getId().equals(actorId);
        boolean isStaff = actorRole == Role.ADMIN || actorRole == Role.DEV;
        if (!isOwner && !isStaff) {
            throw new SlotSyncException(HttpStatus.FORBIDDEN, "You do not have permission to view this feedback report.");
        }
    }

    private String sanitizeFilename(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BadRequestException("Attachment filename is missing.");
        }
        String base = raw.replace('\\', '/');
        int slash = base.lastIndexOf('/');
        if (slash >= 0) base = base.substring(slash + 1);
        base = base.replaceAll("[^A-Za-z0-9._-]", "_");
        if (base.isBlank() || base.equals(".") || base.equals("..")) {
            return "attachment.bin";
        }
        return base.length() > 140 ? base.substring(base.length() - 140) : base;
    }

    private String extractExtension(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot == filename.length() - 1) return "";
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private void validateFileSignature(String ext, byte[] bytes) {
        if (bytes.length < 4) {
            if ("txt".equals(ext) || "log".equals(ext)) return;
            throw new BadRequestException("Uploaded file appears corrupted or incomplete.");
        }
        boolean ok = switch (ext) {
            case "png" -> bytes[0] == (byte) 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47;
            case "jpg", "jpeg" -> bytes[0] == (byte) 0xFF && bytes[1] == (byte) 0xD8 && bytes[2] == (byte) 0xFF;
            case "gif" -> bytes[0] == 'G' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == '8';
            case "webp" -> bytes.length >= 12
                    && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                    && bytes[8] == 'W' && bytes[9] == 'E' && bytes[10] == 'B' && bytes[11] == 'P';
            case "pdf" -> bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F';
            case "txt", "log" -> {
                String head = new String(bytes, 0, Math.min(bytes.length, 256), StandardCharsets.UTF_8)
                        .toLowerCase(Locale.ROOT);
                yield !head.contains("<script") && !head.contains("<!doctype html");
            }
            default -> false;
        };
        if (!ok) {
            throw new BadRequestException(
                    "Uploaded file content does not match its ." + ext + " extension. Please upload a valid file.");
        }
    }

    private FeedbackDto toDto(FeedbackReport f) {
        return new FeedbackDto(
                f.getId(),
                f.getUser().getId(),
                f.getUser().getFullName(),
                f.getUser().getEmail(),
                f.getUser().getRole().name(),
                f.getUser().getUniversityId(),
                f.getCategory(),
                f.getSeverity(),
                f.getSubject(),
                f.getDescription(),
                f.getPageUrl(),
                f.getRating(),
                f.isHasAttachment(),
                f.getAttachmentFilename(),
                f.getAttachmentContentType(),
                f.getAttachmentSizeBytes(),
                f.getStatus(),
                f.getAdminResponse(),
                f.getRespondedBy() != null ? f.getRespondedBy().getFullName() : null,
                f.getRespondedAt(),
                f.getCreatedAt(),
                f.getUpdatedAt()
        );
    }
}

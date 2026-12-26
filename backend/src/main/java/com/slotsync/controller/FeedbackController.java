package com.slotsync.controller;

import com.slotsync.dto.common.ApiResponse;
import com.slotsync.dto.feedback.FeedbackDtos.FeedbackDto;
import com.slotsync.dto.feedback.FeedbackDtos.FeedbackPageDto;
import com.slotsync.dto.feedback.FeedbackDtos.UpdateFeedbackStatusRequest;
import com.slotsync.entity.FeedbackCategory;
import com.slotsync.entity.FeedbackSeverity;
import com.slotsync.entity.FeedbackStatus;
import com.slotsync.security.UserPrincipal;
import com.slotsync.service.FeedbackService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;

@RestController
@RequiredArgsConstructor
@Tag(name = "Feedback & Bug Reports")
public class FeedbackController {

    private final FeedbackService feedbackService;

    @PostMapping(value = "/api/feedback", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<FeedbackDto>> submit(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "BUG_REPORT") FeedbackCategory category,
            @RequestParam(defaultValue = "MEDIUM") FeedbackSeverity severity,
            @RequestParam String subject,
            @RequestParam String description,
            @RequestParam(required = false) String pageUrl,
            @RequestParam(required = false) Integer rating,
            @RequestPart(value = "file", required = false) MultipartFile file,
            HttpServletRequest httpRequest
    ) {
        FeedbackDto created = feedbackService.submitFeedback(
                principal.getId(), category, severity, subject, description, pageUrl, rating, file,
                RequestUtils.clientIp(httpRequest)
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Thank you! Your feedback has been submitted to the SlotSync team.", created));
    }

    @GetMapping("/api/feedback/my")
    public ApiResponse<FeedbackPageDto> myFeedback(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(feedbackService.getMyFeedback(principal.getId(), page, size));
    }

    @GetMapping("/api/feedback/{id}")
    public ApiResponse<FeedbackDto> getById(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        return ApiResponse.ok(feedbackService.getById(id, principal.getId(), principal.getRole()));
    }

    @GetMapping("/api/feedback/{id}/attachment")
    public ResponseEntity<byte[]> downloadAttachment(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id
    ) {
        FeedbackService.AttachmentDownload dl = feedbackService.getAttachment(
                id, principal.getId(), principal.getRole());

        ContentDisposition disposition = (dl.inlineImage() ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(dl.filename(), StandardCharsets.UTF_8)
                .build();

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType(dl.contentType()))
                .contentLength(dl.data().length)
                .body(dl.data());
    }

    @DeleteMapping("/api/feedback/{id}")
    public ApiResponse<Void> deleteReport(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            HttpServletRequest httpRequest
    ) {
        feedbackService.deleteReport(id, principal.getId(), principal.getRole(), RequestUtils.clientIp(httpRequest));
        return ApiResponse.ok("Feedback report deleted.", null);
    }

    @GetMapping("/api/admin/feedback")
    @PreAuthorize("hasAnyRole('ADMIN', 'DEV')")
    public ApiResponse<FeedbackPageDto> adminList(
            @RequestParam(required = false) FeedbackStatus status,
            @RequestParam(required = false) FeedbackCategory category,
            @RequestParam(required = false) FeedbackSeverity severity,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return ApiResponse.ok(feedbackService.adminSearch(status, category, severity, search, page, size));
    }

    @PatchMapping("/api/admin/feedback/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'DEV')")
    public ApiResponse<FeedbackDto> adminRespond(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable Long id,
            @Valid @RequestBody UpdateFeedbackStatusRequest req,
            HttpServletRequest httpRequest
    ) {
        return ApiResponse.ok("Feedback status updated and user notified.",
                feedbackService.adminRespond(id, req, principal.getId(), RequestUtils.clientIp(httpRequest)));
    }
}

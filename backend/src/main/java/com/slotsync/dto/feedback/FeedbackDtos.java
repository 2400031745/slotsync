package com.slotsync.dto.feedback;

import com.slotsync.entity.FeedbackCategory;
import com.slotsync.entity.FeedbackSeverity;
import com.slotsync.entity.FeedbackStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class FeedbackDtos {
    private FeedbackDtos() {}

    public record FeedbackDto(
            Long id,
            Long userId,
            String userFullName,
            String userEmail,
            String userRole,
            String userUniversityId,
            FeedbackCategory category,
            FeedbackSeverity severity,
            String subject,
            String description,
            String pageUrl,
            Integer rating,
            boolean hasAttachment,
            String attachmentFilename,
            String attachmentContentType,
            Long attachmentSizeBytes,
            FeedbackStatus status,
            String adminResponse,
            String respondedByName,
            Instant respondedAt,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record FeedbackPageDto(
            List<FeedbackDto> content,
            int page,
            int size,
            long totalElements,
            int totalPages,
            long openCount,
            long inReviewCount,
            long resolvedCount
    ) {}

    public record UpdateFeedbackStatusRequest(
            @NotNull FeedbackStatus status,
            @Size(max = 2000, message = "Response must not exceed 2000 characters.")
            String adminResponse
    ) {}
}

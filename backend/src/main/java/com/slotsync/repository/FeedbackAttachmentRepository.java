package com.slotsync.repository;

import com.slotsync.entity.FeedbackAttachment;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FeedbackAttachmentRepository extends JpaRepository<FeedbackAttachment, Long> {
}

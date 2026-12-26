-- ============================================================================
-- SlotSync Feedback & Bug Reporting Schema (V6)
-- Stores user-submitted feedback, bug reports, ratings, and persistent
-- screenshots/files in MySQL so attachments survive stateless redeploys.
-- ============================================================================

CREATE TABLE feedback_reports (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    category VARCHAR(32) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    subject VARCHAR(160) NOT NULL,
    description TEXT NOT NULL,
    page_url VARCHAR(300),
    rating INT,
    has_attachment BOOLEAN NOT NULL DEFAULT FALSE,
    attachment_filename VARCHAR(255),
    attachment_content_type VARCHAR(120),
    attachment_size_bytes BIGINT,
    status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    admin_response TEXT,
    responded_by_id BIGINT,
    responded_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_feedback_responder FOREIGN KEY (responded_by_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_feedback_category CHECK (category IN ('BUG_REPORT', 'BOOKING_ISSUE', 'UI_UX', 'FEATURE_REQUEST', 'GENERAL')),
    CONSTRAINT chk_feedback_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT chk_feedback_status CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'))
);

CREATE INDEX idx_feedback_user_created ON feedback_reports (user_id, created_at);
CREATE INDEX idx_feedback_status_created ON feedback_reports (status, created_at);
CREATE INDEX idx_feedback_category ON feedback_reports (category);

CREATE TABLE feedback_attachments (
    feedback_id BIGINT NOT NULL,
    data MEDIUMBLOB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (feedback_id),
    CONSTRAINT fk_feedback_att_report FOREIGN KEY (feedback_id) REFERENCES feedback_reports (id) ON DELETE CASCADE
);

-- ============================================================================
-- SlotSync Audit Hardening & Persistence Schema (V7)
-- Compatible with MySQL 8.0+ / MySQL 9.x (InnoDB, utf8mb4) & H2 MySQL mode
-- ============================================================================

-- 1. Durable Idempotency Keys for booking creation & waitlist offer acceptance
CREATE TABLE idempotency_keys (
    idempotency_key VARCHAR(128) NOT NULL,
    user_id BIGINT NOT NULL,
    operation VARCHAR(40) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_json TEXT NOT NULL,
    http_status INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    PRIMARY KEY (idempotency_key),
    CONSTRAINT fk_idempotency_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_idempotency_expires ON idempotency_keys (expires_at);
CREATE INDEX idx_idempotency_user_op ON idempotency_keys (user_id, operation);

-- 2. Distributed DB-backed Scheduler Locks (multi-replica safe leases + readiness heartbeat)
CREATE TABLE scheduler_locks (
    job_name VARCHAR(80) NOT NULL,
    locked_until TIMESTAMP NULL,
    locked_by VARCHAR(120),
    last_run_at TIMESTAMP NULL,
    last_status VARCHAR(40),
    last_message VARCHAR(255),
    PRIMARY KEY (job_name)
);

INSERT INTO scheduler_locks (job_name, last_status) VALUES
    ('WAITLIST_EXPIRY', 'NEVER_RUN'),
    ('BOOKING_REMINDERS', 'NEVER_RUN'),
    ('BOOKING_LIFECYCLE', 'NEVER_RUN'),
    ('IDEMPOTENCY_CLEANUP', 'NEVER_RUN');

-- 3. Persistent Uploaded Resource Images (survive stateless Railway container redeploys)
CREATE TABLE uploaded_images (
    filename VARCHAR(120) NOT NULL,
    content_type VARCHAR(60) NOT NULL,
    size_bytes BIGINT NOT NULL,
    data MEDIUMBLOB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (filename)
);

-- 4. Booking enhancements: 24-hour reminder tracking + Faculty recurring series linkage
ALTER TABLE bookings ADD COLUMN reminder_24h_sent_at TIMESTAMP NULL;
ALTER TABLE bookings ADD COLUMN recurrence_group_id VARCHAR(64) NULL;
CREATE INDEX idx_bookings_recurrence_group ON bookings (recurrence_group_id);
CREATE INDEX idx_bookings_user_res_window ON bookings (user_id, resource_id, status, start_date_time, end_date_time);

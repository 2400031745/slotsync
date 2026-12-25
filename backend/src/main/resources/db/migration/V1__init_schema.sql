-- ============================================================================
-- SlotSync Initial Database Schema (V1)
-- Compatible with MySQL 8.0+ / MySQL 9.x (InnoDB, utf8mb4) & H2 MySQL mode
-- ============================================================================

CREATE TABLE departments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(20) NOT NULL,
    name VARCHAR(120) NOT NULL,
    building VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_departments_code UNIQUE (code)
);

CREATE TABLE users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL,
    university_id VARCHAR(60) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    department_id BIGINT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    phone VARCHAR(30),
    bio VARCHAR(500),
    last_login_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_users_email UNIQUE (email),
    CONSTRAINT uk_users_university_id UNIQUE (university_id),
    CONSTRAINT fk_users_department FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
    CONSTRAINT chk_users_role CHECK (role IN ('STUDENT', 'FACULTY', 'ADMIN'))
);
CREATE INDEX idx_users_role_active ON users (role, active);
CREATE INDEX idx_users_department ON users (department_id);

CREATE TABLE resource_categories (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    icon VARCHAR(60),
    color_hex VARCHAR(20),
    requires_approval_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_resource_categories_name UNIQUE (name),
    CONSTRAINT uk_resource_categories_slug UNIQUE (slug)
);

CREATE TABLE resources (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(140) NOT NULL,
    code VARCHAR(40) NOT NULL,
    category_id BIGINT NOT NULL,
    department_id BIGINT,
    building VARCHAR(120) NOT NULL,
    floor VARCHAR(30),
    room_number VARCHAR(40),
    capacity INT NOT NULL,
    booking_mode VARCHAR(30) NOT NULL DEFAULT 'EXCLUSIVE',
    description TEXT,
    facilities TEXT,
    booking_rules TEXT,
    image_url VARCHAR(500),
    gallery_urls TEXT,
    min_booking_minutes INT NOT NULL DEFAULT 30,
    max_booking_minutes INT NOT NULL DEFAULT 240,
    slot_increment_minutes INT NOT NULL DEFAULT 30,
    requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
    max_advance_days INT NOT NULL DEFAULT 30,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_resources_code UNIQUE (code),
    CONSTRAINT fk_resources_category FOREIGN KEY (category_id) REFERENCES resource_categories (id),
    CONSTRAINT fk_resources_department FOREIGN KEY (department_id) REFERENCES departments (id) ON DELETE SET NULL,
    CONSTRAINT chk_resources_booking_mode CHECK (booking_mode IN ('EXCLUSIVE', 'SHARED_CAPACITY')),
    CONSTRAINT chk_resources_status CHECK (status IN ('ACTIVE', 'MAINTENANCE', 'INACTIVE')),
    CONSTRAINT chk_resources_capacity CHECK (capacity >= 1)
);
CREATE INDEX idx_resources_status_building ON resources (status, building, capacity);
CREATE INDEX idx_resources_category ON resources (category_id);
CREATE INDEX idx_resources_department ON resources (department_id);

CREATE TABLE resource_schedules (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resource_id BIGINT NOT NULL,
    day_of_week VARCHAR(12) NOT NULL,
    open_time TIME NOT NULL,
    close_time TIME NOT NULL,
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_resource_schedules_day UNIQUE (resource_id, day_of_week),
    CONSTRAINT fk_resource_schedules_resource FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE
);

CREATE TABLE blocked_slots (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resource_id BIGINT NOT NULL,
    start_date_time TIMESTAMP NOT NULL,
    end_date_time TIMESTAMP NOT NULL,
    reason VARCHAR(500) NOT NULL,
    block_type VARCHAR(30) NOT NULL DEFAULT 'MAINTENANCE',
    created_by BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_blocked_slots_resource FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE,
    CONSTRAINT fk_blocked_slots_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_blocked_slots_type CHECK (block_type IN ('MAINTENANCE', 'EVENT', 'HOLIDAY'))
);
CREATE INDEX idx_blocked_slots_resource_window ON blocked_slots (resource_id, start_date_time, end_date_time);

CREATE TABLE bookings (
    id BIGINT NOT NULL AUTO_INCREMENT,
    booking_reference VARCHAR(40) NOT NULL,
    resource_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    booking_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    start_date_time TIMESTAMP NOT NULL,
    end_date_time TIMESTAMP NOT NULL,
    purpose VARCHAR(500) NOT NULL,
    attendee_count INT NOT NULL DEFAULT 1,
    seats_reserved INT NOT NULL DEFAULT 1,
    status VARCHAR(30) NOT NULL,
    qr_token VARCHAR(120) NOT NULL,
    checked_in_at TIMESTAMP NULL,
    cancellation_reason VARCHAR(500),
    cancelled_at TIMESTAMP NULL,
    cancelled_by BIGINT,
    approved_by BIGINT,
    approved_at TIMESTAMP NULL,
    reminder_sent_at TIMESTAMP NULL,
    waiting_list_id BIGINT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_bookings_reference UNIQUE (booking_reference),
    CONSTRAINT uk_bookings_qr_token UNIQUE (qr_token),
    CONSTRAINT fk_bookings_resource FOREIGN KEY (resource_id) REFERENCES resources (id),
    CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_bookings_cancelled_by FOREIGN KEY (cancelled_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_bookings_approved_by FOREIGN KEY (approved_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT chk_bookings_status CHECK (status IN ('PENDING_APPROVAL', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW')),
    CONSTRAINT chk_bookings_seats CHECK (seats_reserved >= 1)
);
CREATE INDEX idx_bookings_resource_status_window ON bookings (resource_id, status, start_date_time, end_date_time);
CREATE INDEX idx_bookings_user_date ON bookings (user_id, booking_date);
CREATE INDEX idx_bookings_status_start ON bookings (status, start_date_time);
CREATE INDEX idx_bookings_date ON bookings (booking_date);

CREATE TABLE waiting_list (
    id BIGINT NOT NULL AUTO_INCREMENT,
    resource_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    requested_date DATE NOT NULL,
    requested_start_time TIME NOT NULL,
    requested_end_time TIME NOT NULL,
    start_date_time TIMESTAMP NOT NULL,
    end_date_time TIMESTAMP NOT NULL,
    seats_requested INT NOT NULL DEFAULT 1,
    purpose VARCHAR(500) NOT NULL,
    urgency_level VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    previous_failed_attempts INT NOT NULL DEFAULT 0,
    fairness_adjustment_score DOUBLE NOT NULL DEFAULT 100.0,
    priority_score DOUBLE NOT NULL DEFAULT 0.0,
    status VARCHAR(20) NOT NULL DEFAULT 'WAITING',
    offer_expires_at TIMESTAMP NULL,
    offer_notified_at TIMESTAMP NULL,
    accepted_booking_id BIGINT,
    active_key VARCHAR(180),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_waiting_list_active_key UNIQUE (active_key),
    CONSTRAINT fk_waiting_list_resource FOREIGN KEY (resource_id) REFERENCES resources (id) ON DELETE CASCADE,
    CONSTRAINT fk_waiting_list_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_waiting_list_booking FOREIGN KEY (accepted_booking_id) REFERENCES bookings (id) ON DELETE SET NULL,
    CONSTRAINT chk_waiting_list_urgency CHECK (urgency_level IN ('LOW', 'NORMAL', 'HIGH', 'CRITICAL')),
    CONSTRAINT chk_waiting_list_status CHECK (status IN ('WAITING', 'OFFERED', 'ACCEPTED', 'EXPIRED', 'CANCELLED'))
);
CREATE INDEX idx_waiting_list_resource_priority ON waiting_list (resource_id, status, priority_score);
CREATE INDEX idx_waiting_list_status_expiry ON waiting_list (status, offer_expires_at);
CREATE INDEX idx_waiting_list_user_status ON waiting_list (user_id, status);

CREATE TABLE notifications (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    type VARCHAR(40) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message VARCHAR(800) NOT NULL,
    reference_type VARCHAR(40),
    reference_id BIGINT,
    idempotency_key VARCHAR(180),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_notifications_idempotency UNIQUE (idempotency_key),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_notifications_user_read_created ON notifications (user_id, is_read, created_at);

CREATE TABLE audit_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    actor_id BIGINT,
    actor_email VARCHAR(160),
    actor_role VARCHAR(30),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(60),
    entity_id VARCHAR(80),
    details VARCHAR(1000),
    ip_address VARCHAR(64),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_audit_logs_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_audit_logs_actor_created ON audit_logs (actor_id, created_at);
CREATE INDEX idx_audit_logs_action_created ON audit_logs (action, created_at);
CREATE INDEX idx_audit_logs_created ON audit_logs (created_at);

CREATE TABLE refresh_tokens (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    token_hash VARCHAR(128) NOT NULL,
    family_id VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_at TIMESTAMP NULL,
    replaced_by_hash VARCHAR(128),
    user_agent VARCHAR(255),
    ip_address VARCHAR(64),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT uk_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (family_id);
CREATE INDEX idx_refresh_tokens_user_revoked ON refresh_tokens (user_id, revoked);

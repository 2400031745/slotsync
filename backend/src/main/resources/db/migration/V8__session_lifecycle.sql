-- ============================================================================
-- SlotSync Session Lifecycle & Idle/Absolute Timeout Schema (V8)
-- Tracks server-enforced inactivity timeout (last_activity_at) and fixed
-- absolute max session duration (absolute_expires_at) per refresh token family.
-- Compatible with MySQL 8.0+ / 9.x & H2 MySQL mode.
-- ============================================================================

ALTER TABLE refresh_tokens ADD COLUMN last_activity_at TIMESTAMP NULL;
ALTER TABLE refresh_tokens ADD COLUMN absolute_expires_at TIMESTAMP NULL;

UPDATE refresh_tokens
SET last_activity_at = COALESCE(created_at, CURRENT_TIMESTAMP),
    absolute_expires_at = expires_at
WHERE last_activity_at IS NULL OR absolute_expires_at IS NULL;

CREATE INDEX idx_refresh_tokens_activity ON refresh_tokens (family_id, last_activity_at);

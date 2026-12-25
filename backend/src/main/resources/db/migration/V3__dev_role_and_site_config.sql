-- ============================================================================
-- SlotSync Schema Upgrade (V3)
-- 1. Adds DEV super-role with database-level singleton enforcement (max 1 DEV).
-- 2. Adds site_settings table for live DEV-editable site configuration & branding.
-- Portable across MySQL 8.0+ / MySQL 9.x and H2 MySQL mode.
-- ============================================================================

ALTER TABLE users DROP CONSTRAINT chk_users_role;
ALTER TABLE users ADD CONSTRAINT chk_users_role CHECK (role IN ('STUDENT', 'FACULTY', 'ADMIN', 'DEV'));

ALTER TABLE users ADD COLUMN dev_singleton_key VARCHAR(10) NULL;
ALTER TABLE users ADD CONSTRAINT uk_users_dev_singleton UNIQUE (dev_singleton_key);

CREATE TABLE site_settings (
    setting_key VARCHAR(80) NOT NULL,
    setting_value TEXT,
    category VARCHAR(40) NOT NULL DEFAULT 'GENERAL',
    description VARCHAR(300),
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by BIGINT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (setting_key),
    CONSTRAINT fk_site_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL
);

INSERT INTO site_settings (setting_key, setting_value, category, description, is_public) VALUES
('site_name', 'SlotSync', 'BRANDING', 'Displayed platform name across navigation and hero.', TRUE),
('site_tagline', 'Smart Campus Resource Booking & Queue Engine', 'BRANDING', 'Primary brand subtitle.', TRUE),
('hero_title_line1', 'Campus Resources.', 'LANDING', 'First line of the landing hero headline.', TRUE),
('hero_title_highlight', 'Fluidly Orchestrated.', 'LANDING', 'Highlighted second line of the landing hero headline.', TRUE),
('hero_description', 'Reserve laboratories, auditoriums, project pods, and shared hardware with atomic conflict locks, fair priority queues, smart alternatives, and real-time campus analytics.', 'LANDING', 'Hero supporting paragraph.', TRUE),
('announcement_enabled', 'false', 'BANNER', 'Show a site-wide frosted announcement bar at the top.', TRUE),
('announcement_text', 'Midterm booking window is now open — reserve lab clusters early to secure priority slots.', 'BANNER', 'Text inside the site-wide announcement banner.', TRUE),
('registration_open', 'true', 'ACCESS', 'Allow new students and faculty to register publicly.', TRUE),
('maintenance_mode', 'false', 'SYSTEM', 'Temporarily pause new bookings for non-DEV users.', TRUE),
('maintenance_message', 'SlotSync is undergoing scheduled maintenance. Please check back shortly.', 'SYSTEM', 'Displayed when maintenance mode is enabled.', TRUE),
('waitlist_offer_expiry_minutes', '15', 'SCHEDULER', 'Minutes a user has to accept a waiting-list offer.', FALSE),
('booking_reminder_minutes', '30', 'SCHEDULER', 'Lead time in minutes before sending upcoming booking reminders.', FALSE),
('support_email', 'support@slotsync.campus.edu', 'BRANDING', 'Campus support email shown in the footer.', TRUE);

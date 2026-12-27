# SlotSync Database Documentation

## Engine & Migration Strategy

- **Production RDBMS**: Railway MySQL 9 (InnoDB, `utf8mb4`, persistent `mysql-volume`)
- **Automated Verification**: Tested on both H2 (MySQL compatibility mode) and real **MySQL 9.7.1 InnoDB**
- **Migrations** (`backend/src/main/resources/db/migration/`):
  - `V1__init_schema.sql`: 11 core tables, foreign keys, unique constraints, CHECK constraints, indexes
  - `V2__seed_reference_data.sql`: baseline catalog & operating hours
  - `V3__dev_role_and_site_config.sql`: singleton `DEV` role (`uk_users_dev_singleton`) & `site_settings`
  - `V4__otp_and_klu_campus_platform.sql`: email OTP tables, KL University Green Fields real venues (18 resources), clubs, events, companions, favorites
  - `V5__hide_personal_sender_email.sql`: replaces personal support email with masked campus placeholder
  - `V6__feedback_reports.sql`: `feedback_reports` + `feedback_attachments` (`MEDIUMBLOB`)
  - `V7__audit_hardening.sql`: `idempotency_keys`, `scheduler_locks`, `uploaded_images` (`MEDIUMBLOB`), `bookings.reminder_24h_sent_at`, `bookings.recurrence_group_id`

## Core & Extended Table Reference

| Table | Added | Key Purpose / Constraints |
| --- | --- | --- |
| `departments`, `resource_categories`, `resources`, `resource_schedules`, `blocked_slots` | V1–V4 | KL University catalog, 7-day schedules, maintenance/event blackouts |
| `users` | V1, V3, V4 | `role IN ('STUDENT','FACULTY','ADMIN','DEV')`, `UNIQUE(email)`, `UNIQUE(university_id)`, `uk_users_dev_singleton`, `email_verified` |
| `bookings` | V1, V4, V7 | `UNIQUE(booking_reference)`, `UNIQUE(qr_token)`, `reminder_sent_at`, `reminder_24h_sent_at`, `recurrence_group_id`, `IDX(user_id, resource_id, status, start_date_time, end_date_time)` |
| `waiting_list` | V1 | `UNIQUE(active_key)` prevents duplicate active entries; cleared on terminal states |
| `notifications` | V1 | `UNIQUE(idempotency_key)` prevents duplicate alerts |
| `audit_logs`, `refresh_tokens` | V1 | Immutable audit trail & SHA-256 refresh token family rotation |
| `site_settings` | V3, V5 | Runtime branding, banners, registration gate, maintenance mode |
| `pending_registrations`, `password_reset_otps` | V4 | Hashed OTP codes, 5-attempt lockout counters, cooldown & expiry |
| `resource_companions`, `user_favorites`, `campus_clubs`, `club_memberships`, `campus_events`, `event_rsvps` | V4 | Connected KL campus graph |
| `feedback_reports`, `feedback_attachments` | V6 | User feedback, bug triage & persistent screenshot `MEDIUMBLOB`s |
| `idempotency_keys` | V7 | Durable `Idempotency-Key` response cache (24h TTL) |
| `scheduler_locks` | V7 | Distributed lease table & heartbeat timestamps for `/api/ready` |
| `uploaded_images` | V7 | Persistent uploaded resource photos (`MEDIUMBLOB`) surviving redeploys |

## Rollback Note for `V7__audit_hardening.sql`
`V7` is strictly additive (new tables + nullable columns on `bookings`). If rolling back application code to `1f4224a`, the older build runs cleanly without dropping `V7` tables/columns. Never modify already-applied Flyway migrations (`V1`–`V7`); create `V8+` for future changes.

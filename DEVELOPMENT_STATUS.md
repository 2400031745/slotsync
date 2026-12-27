# SlotSync Development Status

Last Updated: 2026-12-27

## Deployment Status
- **Live on Railway (`miraculous-luck` / `production`)**:
  - Frontend (React 18 + Nginx 1.27 with same-origin `/api/` proxy & security headers): `https://frontend-production-81ac1106.up.railway.app`
  - Backend (Java 21, Spring Boot 3.5.7, `prod` profile): `https://backend-production-ba46bcce.up.railway.app` (proxied same-origin via `/api/` on frontend host)
  - Database: Persistent Railway MySQL 9 (`mysql-volume`), Flyway migrations `V1`–`V7`
  - Transactional Email OTP: Brevo HTTPS REST API (`BREVO_API_KEY`, port `443`); personal sender address masked/hidden from all public UI and errors
  - Local Docker stack (`docker-compose.yml`) configured for development with MySQL 8, Spring Boot, and Nginx

## Completed (through Audit Hardening V7)
- [x] **Core Schema & Migrations (`V1`–`V7`)**:
  - `V1__init_schema.sql`: 11 core tables (`departments`, `users`, `resource_categories`, `resources`, `resource_schedules`, `blocked_slots`, `bookings`, `waiting_list`, `notifications`, `audit_logs`, `refresh_tokens`)
  - `V2__seed_reference_data.sql`: baseline catalog & Mon–Sun schedules
  - `V3__dev_role_and_site_config.sql`: singleton `DEV` role (`uk_users_dev_singleton`) & `site_settings`
  - `V4__otp_and_klu_campus_platform.sql`: email OTP tables, KL University Green Fields real blocks/18 resources, `resource_companions`, `user_favorites`, `campus_clubs`, `club_memberships`, `campus_events`, `event_rsvps`
  - `V5__hide_personal_sender_email.sql`: masks personal sender email in `site_settings`
  - `V6__feedback_reports.sql`: `feedback_reports` + `feedback_attachments` (`MEDIUMBLOB`)
  - `V7__audit_hardening.sql`: `idempotency_keys`, `scheduler_locks`, `uploaded_images` (`MEDIUMBLOB`), `bookings.reminder_24h_sent_at`, `bookings.recurrence_group_id`
- [x] **Algorithm A–D Hardening**:
  - Null/malformed rules & operating-window guards (never NPEs)
  - Exact minute precision check (rejects sub-minute seconds/nanos)
  - Start-time grid alignment relative to `operatingWindow.openTime()`
  - Strict future check (`!newStart.isAfter(now)`) using injected `Asia/Kolkata` (`campusClock`)
  - Overflow-safe `long` sweep-line (`computePeakConcurrentSeatsLong`) with departures before arrivals
  - Same-calendar-day IST invariant documented in API & UI
- [x] **Concurrency, Idempotency & Multi-Replica Safety**:
  - Per-resource `PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`) lock across booking creation, recurring series, cancellation + waitlist promotion, offer acceptance, approval/rejection, maintenance block creation/deletion, resource edits/deactivation
  - Same-user overlapping booking prevention even on `SHARED_CAPACITY` resources
  - Resource update guards: rejects reducing `capacity` below future peak occupancy and rejects changing `bookingMode` while active future bookings/offers exist
  - Durable `Idempotency-Key` support on `POST /api/bookings` and `POST /api/waiting-list/{id}/accept-offer` (same payload replays; mismatch returns `409 Conflict`)
  - DB-backed scheduler leases (`scheduler_locks`) for `WAITLIST_EXPIRY`, `BOOKING_REMINDERS` (24h + 30m idempotent reminders), `BOOKING_LIFECYCLE` (row-locked `COMPLETED`/`NO_SHOW`), and `IDEMPOTENCY_CLEANUP`
- [x] **Security Hardening**:
  - OTP brute-force lockout persisted (`noRollbackFor` + row lock, 5-try cap, 60s cooldown)
  - `X-Forwarded-For` right-to-left proxy hop parsing + per-email auth rate limiting
  - Rotating `HttpOnly` refresh cookies with 10s dual-tab grace & reuse family revocation; automatic revocation on user deactivation or role change
  - `JwtAuthenticationFilter` verifies live `user.isActive()` on every request
  - Magic-byte + `ImageIO` dimension checks (`4096×4096` max) on persistent MySQL `uploaded_images` served with `X-Content-Type-Options: nosniff`
  - Clean `404` for disabled Swagger/OpenAPI routes & `.map` source maps; `400` for malformed JSON/query params
  - `security-headers.conf` (`CSP`, `HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`)
- [x] **Observability & User-Facing P1/P2 Features**:
  - `GET /api/health` (version, commit SHA, build time, timezone) & `GET /api/ready` (DB `SELECT 1`, Flyway version/count, scheduler heartbeats)
  - RFC 5545 `.ics` calendar export (IST → UTC) in `QrPassModal` and `MyBookingsPage`
  - Waitlist 40/30/20/10 score breakdown bars & queue transparency notices
  - Faculty/Admin/DEV weekly recurring bookings (preview + all-or-nothing create, max 12 weeks)
  - Authorized QR Check-In Operator Scanner (`/faculty/scanner`, `/admin/scanner`) with non-PII outcomes & audit logs
  - Availability freshness timestamp + auto-refresh on `409` conflict
  - Side-by-side Resource Comparison (up to 3 spaces) on `ResourceExplorerPage`
  - Admin Maintenance Impact Preview + 7-Day Operating Hours Editor in `AdminResourcesPage`
  - Cancellation & No-Show policy notices & Feedback/Bug Reports portal with screenshots

## Tests Executed (2026-12-27)
- **Backend H2 (`mvn test -B`)**: `Tests run: 33, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
  - `PdfAuditUnitTest`: 5/5 (null/bounds guards, sub-minute precision, grid alignment, strict `now`, nested/adjacent/overflow sweep-line, leap day, year rollover)
  - `SlotSyncAlgorithmsTest`: 5/5
  - `SecurityAuditTest`: 7/7 (OTP lockout, refresh grace/reuse, XFF spoofing, IST checks, early check-in rejection, event lock, schedule flush)
  - `SlotSyncIntegrationTest`: 7/7 (registration/RBAC, conflict/alternatives/waitlist/expiry, 6-thread exclusive [1 win/5 conflicts], 8-contender capacity-6 pool [6 wins/2 conflicts], DEV singleton, campus events)
  - `StudentFacultyJourneyTest`: 1/1 (3 Students + 2 Faculty + 1 Admin full journey + Feedback/Bug uploads)
  - `EmailServiceTest`: 3/3 (Brevo HTTPS mock, fallback handling)
  - `PdfAuditIntegrationTest`: 5/5 (20-thread exclusive [1 win/19 conflicts], 6-thread idempotency storm [1 row], Faculty recurring all-or-nothing, QR scanner outcomes, capacity shrink/mode guards, DB image upload + `nosniff`, `scheduler_locks` lease exclusivity, deactivated JWT `401`, `/api/health` & `/api/ready`, malformed `400`)
- **Backend Real MySQL 9.7.1 InnoDB (`slotsync_qa` temporary DB, dropped after run)**: `Tests run: 20, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`)
  - `SecurityAuditTest` (7/7), `SlotSyncIntegrationTest` (7/7), `StudentFacultyJourneyTest` (1/1), `PdfAuditIntegrationTest` (5/5) — all Flyway `V1`–`V7` migrations, row locks, and unique constraints verified on real InnoDB!
- **Frontend Jest (`CI=true npm test -- --watchAll=false`)**: `Test Suites: 2 passed, 2 total · Tests: 10 passed, 10 total`
- **Frontend Production Build (`GENERATE_SOURCEMAP=false CI=true npm run build`)**: `Compiled successfully` (321.16 kB JS / 10.9 kB CSS gzipped, `0` `.map` files)

## Known Limitations / Honest Scope Notes
- **Automated Chrome Visual E2E**: Chrome DevTools remote debugging was disabled on the host machine, so live authenticated multi-role visual click-through in Chrome should be completed manually using the smoke-test checklist.
- **Same-Calendar-Day Booking Invariant**: Overnight reservations crossing midnight IST are intentionally unsupported and rejected cleanly with `INVALID_TIME_RANGE`.
- **Camera Barcode Scanning**: The QR Scanner accepts scanned hardware/mobile-camera QR JSON payloads, raw tokens, or `SYN-XXXX` booking references; in-browser live webcam decoding (`html5-qrcode`) is deferred to P3.
- **Flyway MySQL Version Notice**: Flyway bundled with Spring Boot 3.5.7 logs a harmless info warning against MySQL 9.7.x (latest officially certified label is 8.1); all `V1`–`V7` migrations and constraints executed cleanly on both Railway MySQL 9 and local MySQL 9.7.1.

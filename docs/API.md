# SlotSync REST API Reference

Base URL: `/api` (proxied same-origin by Nginx in Docker/Railway production) or `http://localhost:8080/api` in local development.
Swagger/OpenAPI is disabled in production (`SWAGGER_ENABLED=false`, returns `404`).

All responses use `ApiResponse<T>`:
```json
{
  "success": true,
  "message": "Success",
  "data": { ... },
  "error": null,
  "timestamp": "2026-12-27T07:00:00Z"
}
```

## Health, Readiness & Metadata
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Liveness + safe build metadata (`version`, `commitSha`, `buildTime`, `timezone`). |
| `GET` | `/api/ready` | Public | Deep readiness: DB `SELECT 1`, Flyway migration count/version, `scheduler_locks` heartbeats (`503` if DB down). |
| `GET` | `/api/meta/stats` | Public | Live aggregate counts. |
| `GET` | `/api/meta/site-config` | Public | Public branding/banner/maintenance flags. |
| `GET` | `/api/meta/categories` · `/departments` · `/buildings` | Public | Catalog taxonomy. |
| `GET` | `/api/uploads/{filename}` | Public | Persistent uploaded resource images from MySQL (`X-Content-Type-Options: nosniff`). |

## Authentication (`/api/auth`)
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register `STUDENT`/`FACULTY` (`ADMIN`/`DEV` blocked). Sends 6-digit OTP via Brevo HTTPS / SMTP. |
| `POST` | `/api/auth/verify-otp` | Public | Verify OTP (5-try locked cap) and establish session. |
| `POST` | `/api/auth/resend-otp` | Public | Resend OTP after cooldown. |
| `POST` | `/api/auth/login` | Public | Rate-limited (per-IP & per-email) authentication. |
| `POST` | `/api/auth/refresh` | Cookie + Origin Guard | Rotate refresh token family (10s dual-tab grace; reuse revokes family). |
| `POST` | `/api/auth/logout` | Cookie + Origin Guard | Revoke token family & clear cookie. |
| `POST` | `/api/auth/forgot-password` · `/reset-password` | Public | Non-enumerating OTP reset with locked 5-try cap. |
| `GET` / `PUT` | `/api/auth/me` | Authenticated | Read or update own profile (cannot alter role/active/universityId). |

## Resources, Bookings & Scanner
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/resources` · `/{id}` · `/{id}/availability?date=` | Public | Search/filter/paginate spaces, details, & slot timeline (`checkedAt` freshness). |
| `POST` | `/api/bookings` | Authenticated | Atomic booking (`SELECT ... FOR UPDATE`). Supports `Idempotency-Key` header. Rejects same-user overlap on same resource. |
| `POST` | `/api/bookings/recurring/preview` | `FACULTY`/`ADMIN`/`DEV` | Preview up to 12 weekly occurrences without mutating DB. |
| `POST` | `/api/bookings/recurring` | `FACULTY`/`ADMIN`/`DEV` | All-or-nothing weekly series sharing `recurrenceGroupId`. |
| `GET` | `/api/bookings/my` · `/{id}` | Authenticated (Owner/`ADMIN`/`DEV`) | Personal booking history / single booking. |
| `PATCH` | `/api/bookings/{id}/cancel` | Owner / `ADMIN` / `DEV` | Cancel with reason & timestamp; triggers waitlist promotion & linked event cancel. |
| `POST` | `/api/bookings/check-in` | Owner / `ADMIN` / `DEV` | Self check-in within `[start - 15m, end]` IST. |
| `POST` | `/api/scanner/verify` · `/check-in` | `FACULTY`/`ADMIN`/`DEV` | Operator QR/reference verification & desk check-in returning non-PII outcomes (`VALID`, `CHECKED_IN`, `TOO_EARLY`, `EXPIRED`, `ALREADY_CHECKED_IN`, `CANCELLED`, `PENDING_APPROVAL`, `NOT_FOUND`). Never logs raw QR tokens. |

## Waiting List (`/api/waiting-list`), Campus Hub, Notifications & Feedback
| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` / `GET` / `DELETE` | `/api/waiting-list` · `/my` · `/{id}` | Authenticated | Join (minute precision, `start > now`), view with 40/30/20/10 score breakdown, or cancel. |
| `POST` | `/api/waiting-list/{id}/accept-offer` | Owner | Supports `Idempotency-Key`. Atomically revalidates rules, resource, & user active state. |
| `GET` / `POST` | `/api/campus/map-summary` · `/resources/{id}/companions` · `/clubs` · `/events` · `/favorites` · `/reliability` | Mixed | KL campus map, paired AV kits, SAC clubs, booking-linked events & RSVPs, favorites, reliability score. |
| `GET` / `PATCH` | `/api/notifications` · `/{id}/read` · `/read-all` | Authenticated | In-app notifications & unread counts. |
| `POST` / `GET` / `DELETE` | `/api/feedback` · `/my` · `/{id}` · `/{id}/attachment` | Authenticated | Submit feedback/bug reports with validated persistent MySQL attachments (max 5 MB, magic bytes, `nosniff`). |
| `GET` | `/api/dashboard/me` | Authenticated | Personal KPIs & 7-day activity trend. |

## Administration (`/api/admin/**` — `ADMIN`, `DEV`)
- `GET /api/admin/dashboard` · `/analytics` · `/users` · `/bookings` · `/waiting-list` · `/audit-logs` · `/feedback`
- `PATCH /api/admin/users/{id}/status?active=` (revokes refresh tokens on deactivation; `ADMIN` cannot modify `ADMIN`/`DEV`)
- `PATCH /api/admin/bookings/{id}/approve` · `/reject` · `/cancel`
- `POST /api/admin/resources` · `PUT /api/admin/resources/{id}` (locks row; guards capacity shrink & `bookingMode` change) · `DELETE /api/admin/resources/{id}`
- `POST /api/admin/resources/upload-image` (magic-byte + `ImageIO` validation, stored in `uploaded_images`)
- `GET /api/admin/resources/{id}/blocked-slots/preview?start=&end=` · `POST` / `DELETE /blocked-slots`
- `PATCH /api/admin/feedback/{id}`

## Singleton Developer Control Plane (`/api/dev/**` — `DEV` only)
- `GET /api/dev/system-overview` · `/mail-status` (masked sender only) · `/site-settings`
- `PUT /api/dev/site-settings`
- `PATCH /api/dev/users/{id}/role` (enforces singleton DEV + revokes user refresh tokens)
- `DELETE /api/dev/users/{id}`
- `POST /api/dev/broadcast`
- `POST` / `DELETE /api/dev/departments` · `/categories`

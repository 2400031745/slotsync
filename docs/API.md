# SlotSync REST API Reference

Base URL: `http://localhost:8080/api` (dev) or `/api` (behind Nginx reverse proxy).
Interactive OpenAPI/Swagger UI (enabled in `dev` profile): `http://localhost:8080/swagger-ui.html`.

All responses use the unified `ApiResponse` envelope:

```json
{
  "success": true,
  "message": "Success",
  "data": { ... },
  "error": null,
  "timestamp": "2026-12-25T10:00:00Z"
}
```

## Authentication Endpoints (`/api/auth`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register as `STUDENT` or `FACULTY` (`ADMIN` blocked with `400`). Returns access JWT + sets `HttpOnly` refresh cookie. |
| `POST` | `/api/auth/login` | Public | Authenticate email + password (rate-limited). Returns access JWT + refresh cookie. |
| `POST` | `/api/auth/refresh` | Refresh Cookie + Origin/Header Guard | Rotate refresh token family and issue new short-lived access JWT. |
| `POST` | `/api/auth/logout` | Optional Bearer + Cookie + Origin Guard | Revoke refresh token family and clear cookie. |
| `POST` | `/api/auth/forgot-password` | Public | Non-enumerating password reset request logged to audit trail. |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile DTO. |
| `PUT` | `/api/auth/me` | Authenticated | Update name, phone, bio, or department. |

## Public Catalog & Metadata Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Application health status (`UP`). |
| `GET` | `/api/meta/stats` | Live aggregate counts for the landing page. |
| `GET` | `/api/meta/categories` | All resource categories. |
| `GET` | `/api/meta/departments` | All academic departments. |
| `GET` | `/api/meta/buildings` | Distinct campus buildings. |
| `GET` | `/api/resources` | Search, filter (`categoryId`, `categorySlug`, `building`, `minCapacity`, `status`, `search`), sort, and paginate resources. |
| `GET` | `/api/resources/{id}` | Resource details, operating hours, upcoming maintenance blocks, and today's utilization. |
| `GET` | `/api/resources/{id}/availability?date=YYYY-MM-DD` | Real-time slot availability timeline with open/partial/full/blocked/past states. |

## Booking Endpoints (`/api/bookings`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/bookings` | Authenticated | Transactionally create a booking with `PESSIMISTIC_WRITE` resource locking. On `409 Conflict`, returns conflict type, explanation, `waitlistEligible`, and top 3 alternative slots. |
| `GET` | `/api/bookings/my?tab=ALL\|UPCOMING\|ACTIVE\|COMPLETED\|CANCELLED` | Authenticated | Paginated personal booking history. |
| `GET` | `/api/bookings/{id}` | Owner or `ADMIN` | Fetch a single booking record. |
| `PATCH` | `/api/bookings/{id}/cancel` | Owner or `ADMIN` | Cancel booking with reason & timestamp; triggers Algorithm B waiting-list promotion. |
| `POST` | `/api/bookings/check-in` | Owner or `ADMIN` | Check in using the booking's unique QR token. |

## Waiting List Endpoints (`/api/waiting-list`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/waiting-list` | Authenticated | Join priority waiting list (duplicate active requests blocked with `409`). |
| `GET` | `/api/waiting-list/my` | Authenticated | User's waiting-list entries with live priority score & rank. |
| `DELETE` | `/api/waiting-list/{id}` | Owner or `ADMIN` | Leave queue; if entry held an active offer, advances queue to next eligible candidate. |
| `POST` | `/api/waiting-list/{id}/accept-offer` | Owner | Atomically convert active temporary offer into a confirmed/pending booking. |

## Notifications & Personal Dashboard

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/me` | Authenticated | User KPI counts, upcoming bookings, 7-day trend chart, recently available resources. |
| `GET` | `/api/notifications` | Authenticated | Paginated in-app notifications + unread badge count. |
| `PATCH` | `/api/notifications/{id}/read` | Owner | Mark notification read. |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all unread notifications read. |

## Admin Endpoints (`/api/admin/**` — requires `ROLE_ADMIN`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | KPI overview, 7-day trends, popular resources, category breakdown, peak hours. |
| `GET` | `/api/admin/analytics?period=daily\|weekly\|monthly` | Full utilization & trend analytics. |
| `GET` | `/api/admin/users` | Search/filter/paginate users. |
| `PATCH` | `/api/admin/users/{id}/status?active=true\|false` | Activate or deactivate user accounts. |
| `GET` | `/api/admin/bookings` | Filter/search all bookings across campus. |
| `PATCH` | `/api/admin/bookings/{id}/approve` | Approve pending booking. |
| `PATCH` | `/api/admin/bookings/{id}/reject` | Reject pending booking with reason & promote waitlist. |
| `PATCH` | `/api/admin/bookings/{id}/cancel` | Cancel booking as admin with reason & promote waitlist. |
| `POST` | `/api/admin/resources` | Create campus resource + operating schedules. |
| `PUT` | `/api/admin/resources/{id}` | Update resource metadata, capacity, rules, or schedules. |
| `DELETE` | `/api/admin/resources/{id}` | Soft-deactivate resource (`status = INACTIVE`). |
| `POST` | `/api/admin/resources/upload-image` | Upload validated JPEG/PNG/WebP image (max 5 MB). |
| `POST` | `/api/admin/resources/{id}/blocked-slots` | Add maintenance/event/holiday blackout & notify affected users. |
| `DELETE` | `/api/admin/resources/{id}/blocked-slots/{blockId}` | Remove blackout slot. |
| `GET` | `/api/admin/waiting-list` | View all waiting-list entries. |
| `GET` | `/api/admin/audit-logs` | Searchable security & operations audit trail. |

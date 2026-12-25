# SlotSync Database Documentation

## Engine & Migration Strategy

- **RDBMS**: MySQL 8.0+ (InnoDB engine, `utf8mb4_unicode_ci`)
- **Migrations**: Flyway (`backend/src/main/resources/db/migration/`)
  - `V1__init_schema.sql`: All 11 normalized tables, foreign keys, unique constraints, and query-optimized indexes.
  - `V2__seed_reference_data.sql`: Reference departments, resource categories, 12 campus resources, weekly operating schedules, and sample maintenance blocks.
- **Test Profile**: H2 in MySQL compatibility mode runs the exact same JPA schema validations and integration tests without requiring live credentials.

## Entity-Relationship Diagram

```mermaid
erDiagram
    departments ||--o{ users : "employs/enrolls"
    departments ||--o{ resources : "owns"
    resource_categories ||--o{ resources : "classifies"
    resources ||--o{ resource_schedules : "defines hours"
    resources ||--o{ blocked_slots : "blocks"
    resources ||--o{ bookings : "reserved by"
    resources ||--o{ waiting_list : "queued for"
    users ||--o{ bookings : "makes"
    users ||--o{ waiting_list : "requests"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "triggers"
    users ||--o{ refresh_tokens : "holds"
    users ||--o{ blocked_slots : "creates"
    bookings o|--o| waiting_list : "originates from"
```

## Table Reference

| Table | Purpose | Key Constraints & Indexes |
| --- | --- | --- |
| `departments` | Academic departments | `PK(id)`, `UNIQUE(code)` |
| `users` | Students, faculty, admins | `PK(id)`, `UNIQUE(email)`, `UNIQUE(university_id)`, `FK(department_id)`, `IDX(role, active)` |
| `resource_categories` | Labs, halls, rooms, spaces, equipment | `PK(id)`, `UNIQUE(name)`, `UNIQUE(slug)` |
| `resources` | Bookable campus resources with capacity & booking mode | `PK(id)`, `UNIQUE(code)`, `FK(category_id)`, `FK(department_id)`, `IDX(status, building, capacity)` |
| `resource_schedules` | Daily open/close hours per resource | `PK(id)`, `UNIQUE(resource_id, day_of_week)` |
| `blocked_slots` | Maintenance, holiday, or campus event blackouts | `PK(id)`, `FK(resource_id)`, `IDX(resource_id, start_date_time, end_date_time)` |
| `bookings` | Reservations, QR check-in tokens, cancellation tracking | `PK(id)`, `UNIQUE(booking_reference)`, `UNIQUE(qr_token)`, `IDX(resource_id, status, start_date_time, end_date_time)`, `IDX(user_id, booking_date)` |
| `waiting_list` | Priority-scored queue & temporary offers | `PK(id)`, `UNIQUE(active_key)`, `IDX(resource_id, status, priority_score)`, `IDX(status, offer_expires_at)` |
| `notifications` | Idempotent in-app notifications | `PK(id)`, `UNIQUE(idempotency_key)`, `IDX(user_id, is_read, created_at)` |
| `audit_logs` | Immutable security & administrative audit trail | `PK(id)`, `IDX(actor_id, created_at)`, `IDX(action, created_at)` |
| `refresh_tokens` | Hashed opaque refresh tokens with family rotation | `PK(id)`, `UNIQUE(token_hash)`, `IDX(family_id)`, `IDX(user_id, revoked)` |

## Active Waiting-List Uniqueness

To prevent duplicate active waiting-list requests even under concurrent submission, `waiting_list.active_key` stores `{userId}:{resourceId}:{startEpoch}:{endEpoch}` while `status IN ('WAITING', 'OFFERED')`, and is reset to `NULL` once the entry becomes `ACCEPTED`, `EXPIRED`, or `CANCELLED`. MySQL permits multiple `NULL` values under a `UNIQUE` index, enforcing exact active-entry uniqueness.

## Environment Variables

All credentials are externalized via environment variables:

- `DB_HOST` (default `localhost`)
- `DB_PORT` (default `3306`)
- `DB_NAME` (default `slotsync`)
- `DB_USERNAME` (default `root`)
- `DB_PASSWORD` (required externally; never committed)

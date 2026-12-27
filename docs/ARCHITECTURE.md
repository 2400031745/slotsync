# SlotSync Architecture Documentation

## 1. Architectural Style: Modular Monolith

SlotSync uses a layered **modular monolith** built with Spring Boot 3 (Java 21), MySQL 8+, and a React 18 (Create React App) SPA. A modular monolith avoids distributed-transaction overhead while strictly enforcing separation of concerns across domain packages:

- `controller/` — HTTP boundary only (validation, status codes, DTO mapping, OpenAPI annotations). Zero business logic.
- `service/` — Transactional domain workflows, authorization/ownership enforcement, audit logging, and event dispatch.
- `algorithm/` — Pure, deterministic, unit-testable scheduling, conflict-detection, waiting-list priority, alternative-slot recommendation, and utilization algorithms.
- `repository/` — Spring Data JPA interfaces, custom JPQL queries, pessimistic write locks (`SELECT ... FOR UPDATE`).
- `entity/` — JPA domain model matching Flyway SQL migrations.
- `dto/` — Immutable/validated request and response records/classes (JPA entities are never serialized over REST).
- `mapper/` — Explicit entity-to-DTO conversion helpers.
- `security/` — Stateless JWT filter, refresh-token rotation service, cookie helper, CSRF origin guard, auth rate limiter, BCrypt encoder.
- `scheduler/` — Background idempotent jobs (`WaitingListOfferScheduler`, `BookingReminderScheduler`, `BookingLifecycleScheduler`).
- `notification/` — In-app notification persistence with idempotency keys.
- `exception/` — Domain exceptions and `@RestControllerAdvice` global handler returning a unified `ApiResponse` envelope.

## 2. System Architecture Diagram

```mermaid
flowchart LR
    Browser["React SPA (Create React App)<br/>In-memory Access JWT + HttpOnly Refresh Cookie"]
    Nginx["Nginx Reverse Proxy<br/>(SPA + /api Proxy)"]
    SecFilter["Spring Security Chain<br/>Rate Limit -> JWT Filter -> Origin Guard -> RBAC"]
    Controllers["REST Controllers<br/>(Auth, Resource, Booking, Waitlist, Admin, Notifications)"]
    Services["Transactional Services<br/>(@Transactional + Pessimistic Locks)"]
    Algorithms["Core Algorithm Package<br/>(Conflict, Priority, Alternatives, Utilization)"]
    Schedulers["Scheduled Jobs<br/>(Offer Expiry, Reminders, Lifecycle)"]
    MySQL[("MySQL 8+ Database<br/>Flyway Migrations + InnoDB Row Locks")]

    Browser -->|"HTTPS / REST JSON"| Nginx
    Nginx --> SecFilter
    SecFilter --> Controllers
    Controllers --> Services
    Services --> Algorithms
    Services --> MySQL
    Schedulers --> Services
    Schedulers --> MySQL
```

## 3. Concurrency Control Strategy

Booking race conditions are eliminated using **pessimistic row-level locking on the parent `resources` row**:

1. Every booking creation, recurring series creation, waiting-list offer acceptance, booking cancellation + waitlist promotion, approval/rejection, resource update/deactivation, and maintenance block creation/deletion opens a database transaction (`READ_COMMITTED`).
2. The service executes `resourceRepository.findByIdForUpdate(resourceId)` (`SELECT ... FOR UPDATE`).
3. Concurrent requests targeting the **same** resource serialize safely; requests targeting **different** resources execute in parallel without contention.
4. Overlap validation (`newStart < existingEnd AND newEnd > existingStart`), same-user overlap check, and overflow-safe `long` sweep-line capacity checks execute inside the lock scope.
5. `Idempotency-Key` responses (`idempotency_keys`) commit atomically inside the same transaction so duplicate retries collapse cleanly.
6. Scheduled background jobs (`WAITLIST_EXPIRY`, `BOOKING_REMINDERS`, `BOOKING_LIFECYCLE`, `IDEMPOTENCY_CLEANUP`) claim DB leases in `scheduler_locks` so multiple Railway replicas never duplicate offers or reminders.
7. Waiting-list duplicate active entries are further protected by a database-level `UNIQUE` constraint on the nullable `active_key` column (populated while `WAITING`/`OFFERED`, cleared when terminal).

## 4. Security Architecture

- **Password Storage**: BCrypt hashing with configurable strength (default 10).
- **Access Tokens**: Short-lived (15 min) signed HS256 JWTs stored strictly in frontend memory (never `localStorage`).
- **Refresh Token Rotation**: Opaque 512-bit random tokens persisted as SHA-256 hashes in `refresh_tokens`. Transmitted via `HttpOnly`, `SameSite`, and (in production) `Secure` cookies scoped to `/api/auth`. Reuse of a revoked token revokes the entire token `family_id`.
- **CSRF Defense**: Cookie-authenticated endpoints (`/api/auth/refresh`, `/api/auth/logout`) enforce allowed `Origin`/`Referer` verification and custom `X-Requested-With: SlotSync` header checking.
- **Role-Based Access Control**: `@EnableMethodSecurity` enforces `ROLE_ADMIN` on `/api/admin/**`, while public registration rejects any `ADMIN` role request. Every user resource endpoint checks ownership (`entity.user.id == currentUser.id`).
- **Rate Limiting**: Thread-safe sliding-window rate limiter on authentication endpoints returning `429 Too Many Requests`.
- **Audit Logging**: Privileged mutations, authentication events, bookings, cancellations, and admin overrides are recorded in `audit_logs`.

## 5. Frontend Architecture

- Built with Create React App (`react-scripts`), JavaScript, Tailwind CSS, and custom CSS tokens.
- `AuthContext` manages in-memory JWT state and silent bootstrap refresh via HttpOnly cookie.
- Axios interceptor attaches the Bearer token, retries once on `401` after refreshing, and queues concurrent 401 calls so only one refresh executes.
- Route guards (`ProtectedRoute`) separate Public, Student, Faculty, and Admin views.

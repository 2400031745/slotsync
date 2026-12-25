# SlotSync — Smart Campus Resource Booking & Queue Management Platform

SlotSync is a full-stack, security-hardened **Smart Campus Resource Booking and Queue Management Platform** built with **Java 21 + Spring Boot 3**, **MySQL 8+ (Flyway)**, and **React 18 (Create React App + Tailwind CSS)**.

It replaces error-prone spreadsheets and manual room ledgers with atomic conflict prevention, priority-based waiting lists, alternative slot recommendations, QR pass check-ins, automated notifications, and real-time utilization analytics.

---

## Problem & Solution

| Campus Challenge | SlotSync Solution |
| --- | --- |
| Double bookings & race conditions | Per-resource `PESSIMISTIC_WRITE` (`SELECT ... FOR UPDATE`) transactions + half-open interval overlap detection |
| Shared-seat capacity overflows | Exact sweep-line peak simultaneous seat verification for `SHARED_CAPACITY` resources |
| Long, unfair waiting queues | Weighted priority scoring (wait 40%, urgency 30%, past misses 20%, fairness 10%) with anti-manipulation caps & auto-expiring offers |
| Rejected bookings with no guidance | Automatic top-3 closest conflict-free alternative slot recommendations |
| Resource no-shows | Unique digital booking reference + scannable QR pass check-in + lifecycle tracking |
| Poor utilization visibility | Daily/weekly/monthly utilization percentage formulas, category shares & peak-hour histograms via Recharts |
| Uncontrolled access | Short-lived in-memory JWTs, rotating `HttpOnly` refresh cookies with reuse detection, RBAC, ownership checks & audit logs |

---

## Core Features

- **Public Pages**: High-contrast SaaS landing page with live DB-backed catalog stats, registration (strictly blocks `ADMIN` role assignment), login with show/hide password, non-enumerating forgot-password flow, and public resource explorer.
- **Student & Faculty Portals**: Dedicated dashboards with KPI cards, 7-day booking trend chart, filterable/sortable/paginated resource explorer, interactive availability slot timeline, booking flow with conflict explanations & top-3 alternatives, QR pass modal & self check-in, My Bookings tabs (`All / Upcoming / Active / Completed / Cancelled`), Smart Waiting List with live countdown & offer acceptance, monthly calendar, notifications center, and profile management.
- **Admin Dashboard**: 8 live KPI cards, full resource CRUD + image uploads + maintenance/event blackout slots (notifying affected users), booking approval/rejection/cancellation workflows, user activation/deactivation + booking history inspection, waiting-list queue monitor, daily/weekly/monthly analytics, searchable security audit logs, and platform settings.

---

## Technology Stack

- **Frontend**: React 18 (Create React App / `react-scripts` 5.0.1), JavaScript, React Router DOM v6, Axios, Tailwind CSS, Custom CSS, Recharts, Lucide React, Framer Motion, React Hook Form, Zod, `qrcode.react`.
- **Backend**: Java 21, Spring Boot 3.5.7, Spring Web, Spring Security, Spring Data JPA, Hibernate 6, Spring Validation, Spring Actuator, JWT (`jjwt` 0.12.6), Lombok, Springdoc OpenAPI / Swagger UI.
- **Database**: MySQL 8+ (InnoDB, `utf8mb4`), MySQL Connector/J, Flyway migrations (`V1__init_schema.sql`, `V2__seed_reference_data.sql`), H2 (MySQL mode) for automated tests.
- **Testing**: JUnit 5, Mockito, Spring Boot Test, MockMvc, multi-threaded concurrency tests, React Testing Library.
- **Deployment**: Multi-stage Dockerfiles, Docker Compose, Nginx reverse proxy, environment-based dev/prod profiles.

---

## Architecture Diagram

```mermaid
flowchart LR
    UI["React SPA (Create React App)<br/>In-Memory JWT + HttpOnly Cookie"]
    Proxy["Nginx Reverse Proxy"]
    Sec["Spring Security<br/>Rate Limit · JWT · Origin Guard · RBAC"]
    API["REST Controllers (DTOs Only)"]
    Svc["Transactional Services<br/>Pessimistic Resource Locks"]
    Alg["Algorithms Package<br/>Conflict · Priority · Alternatives · Utilization"]
    Jobs["Idempotent Schedulers<br/>Offer Expiry · Reminders · Lifecycle"]
    DB[("MySQL 8+ (Flyway)")]

    UI --> Proxy --> Sec --> API --> Svc
    Svc --> Alg
    Svc --> DB
    Jobs --> Svc
```

Detailed guide: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

---

## Database Schema Summary

11 normalized tables managed by Flyway: `departments`, `users`, `resource_categories`, `resources`, `resource_schedules`, `blocked_slots`, `bookings`, `waiting_list`, `notifications`, `audit_logs`, `refresh_tokens`.

Full ER diagram & index documentation: [docs/DATABASE.md](docs/DATABASE.md)

---

## Core Algorithms & Complexity

| Algorithm | Class | Complexity | Key Guarantee |
| --- | --- | --- | --- |
| A. Conflict Detection | `ConflictDetectionAlgorithm` | `O(B + M)` exclusive / `O(B log B)` sweep-line shared | Exact overlap `newStart < existingEnd && newEnd > existingStart` & peak seat count |
| B. Priority Waiting List | `WaitingListPriorityAlgorithm` | `O(N log N)` | Wait 40% + Urgency 30% + Misses 20% + Fairness 10%; deterministic tie-breaking |
| C. Alternative Slots | `AlternativeSlotRecommendationAlgorithm` | `O(D × S × B log B)` | Returns top 3 valid intervals ranked by temporal proximity |
| D. Utilization Analytics | `ResourceUtilizationAlgorithm` | `O(B log B)` | `(Booked Hours / Available Operating Hours) × 100`, safe on zero hours |

Deep-dive formulas & anti-manipulation controls: [docs/ALGORITHMS.md](docs/ALGORITHMS.md)

---

## Project Directory Structure

```text
SlotSync/
├── backend/                  # Spring Boot 3.5 (Java 21, Maven)
│   ├── src/main/java/com/slotsync/
│   │   ├── algorithm/        # Algorithms A–D
│   │   ├── config/           # Properties, OpenAPI, Security, DemoDataSeeder
│   │   ├── controller/       # REST endpoints (no business logic)
│   │   ├── dto/              # Validated Java 21 record DTOs
│   │   ├── entity/           # JPA entities & enums
│   │   ├── exception/        # GlobalExceptionHandler & domain exceptions
│   │   ├── mapper/           # Explicit entity <-> DTO mapping
│   │   ├── notification/     # Idempotent in-app notifications
│   │   ├── repository/       # Spring Data JPA + FOR UPDATE locks
│   │   ├── scheduler/        # Offer expiry, reminders, lifecycle jobs
│   │   ├── security/         # JWT, HttpOnly cookie, CSRF origin guard, rate limit
│   │   └── service/          # Transactional domain services
│   ├── src/main/resources/
│   │   ├── application*.yml
│   │   └── db/migration/     # Flyway V1 & V2
│   ├── src/test/             # JUnit 5 algorithm + concurrency integration tests
│   └── Dockerfile
├── frontend/                 # React 18 Create React App + Tailwind CSS
│   ├── public/images/        # Local photorealistic campus resource photos
│   ├── src/
│   │   ├── components/       # common, booking, resources, charts
│   │   ├── context/          # AuthContext (in-memory JWT), ToastContext
│   │   ├── hooks/            # useDebounce
│   │   ├── layouts/          # DashboardLayout (deep navy sidebar + top bar)
│   │   ├── pages/            # public, student, faculty, admin, shared
│   │   ├── routes/           # ProtectedRoute
│   │   ├── services/         # Axios interceptor client & API endpoints
│   │   ├── styles/           # Tailwind + CSS design tokens
│   │   └── utils/            # Date, time, countdown & strength formatters
│   ├── Dockerfile
│   └── nginx.conf
├── database/                 # DB setup notes
├── docs/                     # ARCHITECTURE, DATABASE, ALGORITHMS, API, DEPLOYMENT
├── docker-compose.yml
├── .env.example
├── DEVELOPMENT_STATUS.md
└── README.md
```

---

## Local Setup & Execution

### 1. Environment Variables
```bash
cp .env.example .env
# Edit .env with your local DB_PASSWORD and a 32+ char JWT_SECRET
```

### 2. MySQL Database Setup
```sql
CREATE DATABASE IF NOT EXISTS slotsync CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 3. Run Backend (Spring Boot)
```bash
cd backend
export DB_HOST=localhost DB_PORT=3306 DB_NAME=slotsync DB_USERNAME=root DB_PASSWORD=your_mysql_password
# Optional secure one-time seeding (NO hardcoded default passwords in source!):
# export SEED_ENABLED=true BOOTSTRAP_ADMIN_EMAIL=admin@campus.edu BOOTSTRAP_ADMIN_PASSWORD='YourStrongPassword!1' DEMO_SEED_PASSWORD='YourDemoPassword!1'
mvn spring-boot:run
```
API runs at `http://localhost:8080/api` · Swagger UI at `http://localhost:8080/swagger-ui.html`.

### 4. Run Frontend (Create React App)
```bash
cd frontend
npm install
npm start
```
UI runs at `http://localhost:3000`.

### 5. Demonstration Accounts
Demonstration accounts are **opt-in** and never contain hardcoded passwords in the repository. When you start the backend with `SEED_ENABLED=true` and `DEMO_SEED_PASSWORD=<your-password>`, these clearly labelled demonstration accounts are provisioned:
- Student: `aarav.student@demo.slotsync.edu`, `maya.student@demo.slotsync.edu`, `rohan.student@demo.slotsync.edu`
- Faculty: `elena.faculty@demo.slotsync.edu`, `david.faculty@demo.slotsync.edu`
- Admin: provisioned strictly via `BOOTSTRAP_ADMIN_EMAIL` + `BOOTSTRAP_ADMIN_PASSWORD`

---

## Testing

```bash
# Backend: Algorithm unit tests + Spring Boot MockMvc + Concurrency race tests
cd backend && mvn test

# Frontend: React Testing Library + production build
cd frontend && CI=true npm test -- --watchAll=false && npm run build
```

---

## API Documentation

Full endpoint summary: [docs/API.md](docs/API.md)

---

## Deployment

Full Docker Compose + Nginx production deployment guide: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

> Note: Docker deployment manifests are prepared and ready, but the app is **not deployed** to a remote environment and `docker` CLI is unavailable on the local build machine.

---

## Screenshots

Local resource photography is bundled inside `frontend/public/images/` (`computer-lab.jpg`, `seminar-hall.jpg`, `meeting-space.jpg`, `equipment-lab.jpg`). Run the app locally to capture UI walkthrough screenshots across Landing, Student, Faculty, and Admin views.

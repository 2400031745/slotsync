# SlotSync — Smart Campus Resource Booking & Queue Management Platform

SlotSync is a full-stack, security-hardened **Smart Campus Resource Booking and Queue Management Platform** tailored to **KL Deemed to be University (KLEF), Green Fields, Vaddeswaram, Vijayawada**. Built with **Java 21 + Spring Boot 3.5.7**, **MySQL 8+/9.x (Flyway V1–V7)**, and **React 18 (Create React App + Tailwind CSS)**.

- **Live Frontend**: https://frontend-production-81ac1106.up.railway.app (same-origin Nginx `/api/` proxy)
- **Live Readiness Check**: https://frontend-production-81ac1106.up.railway.app/api/ready
- **Repository**: https://github.com/2400031745/slotsync

---

## Key Features

- **Public Portal**: Apple Liquid Glass landing page (Snow White, Cobalt Blue `#0047AB`, Radium `#24F08E`), live catalog stats, public resource explorer & comparison (up to 3 spaces), KL Campus Map, Clubs & Events, OTP-verified registration (`STUDENT`/`FACULTY` only — `ADMIN`/`DEV` strictly blocked), login, and OTP password reset.
- **Student & Faculty Workspaces**: Sliding floating-glass navigation drawer, KPI dashboards with reliability score & saved spaces, interactive availability timelines with freshness timestamps, atomic booking with conflict explanations & top-3 alternatives, `Idempotency-Key` double-submit protection, RFC 5545 `.ics` calendar export (IST → UTC), digital QR passes, Smart Waiting List with live countdown & 40/30/20/10 score breakdown bars, Feedback & Bug Reports with persistent MySQL screenshot uploads, and **Faculty/Staff** weekly recurring bookings (preview + all-or-nothing) + **QR Check-In Operator Scanner**.
- **Admin & Singleton DEV Control Plane**: Full resource CRUD, 7-day operating hours editor, persistent MySQL image uploads (`nosniff`), maintenance blackout impact preview, booking approval/rejection/cancel workflows, user activation/deactivation (immediate JWT & refresh revocation), analytics (Recharts), immutable audit logs, feedback triage, and singleton `DEV` Studio (`uk_users_dev_singleton`, `site_settings`, broadcasts, taxonomy, role promotion).

---

## Architecture

```mermaid
flowchart LR
    UI["React 18 SPA (CRA)<br/>In-Memory JWT + 1st-Party Refresh Cookie"]
    Nginx["Nginx 1.27 (Railway Frontend)<br/>CSP/HSTS + Same-Origin /api Proxy"]
    Sec["Spring Security<br/>XFF Rate Limit · Live Active Check · RBAC"]
    API["REST Controllers (DTOs Only)"]
    Svc["Transactional Services<br/>SELECT ... FOR UPDATE + Idempotency Keys"]
    Alg["Algorithms Package (A–D)<br/>Asia/Kolkata Clock"]
    Jobs["Multi-Replica Safe Schedulers<br/>DB Lease Locks (scheduler_locks)"]
    DB[("MySQL 9 / InnoDB (Flyway V1–V7)")]
    Brevo["Brevo HTTPS API (Port 443)"]

    UI --> Nginx --> Sec --> API --> Svc
    Svc --> Alg
    Svc --> DB
    Svc --> Brevo
    Jobs --> Svc
```

---

## Core Algorithms

| Algorithm | Class | Complexity | Guarantee |
| --- | --- | --- | --- |
| A. Conflict Detection | `ConflictDetectionAlgorithm` | `O(B + M)` / `O(B log B)` | Half-open `[start,end)`, whole-minute precision, start-grid alignment, strict `start > now` (IST), overflow-safe `long` sweep-line |
| B. Priority Waiting List | `WaitingListPriorityAlgorithm` | `O(N log N)` | Wait 40% + Urgency 30% + Prior Misses 20% + 30d Fairness 10%; deterministic tie-break; student urgency capped at `HIGH` |
| C. Alternative Slots | `AlternativeSlotRecommendationAlgorithm` | `O(D × S × B log B)` | Top 3 valid intervals ranked by temporal proximity |
| D. Resource Utilization | `ResourceUtilizationAlgorithm` | `O(B log B)` | `(Booked Hours / Available Operating Hours) × 100`, safe on zero hours |

---

## Verification Summary (2026-12-27)

- **Backend H2 (`cd backend && mvn test -B`)**: **33/33 passed**
- **Backend Real MySQL 9.7.1 InnoDB (`slotsync_qa`)**: **20/20 passed** (20-thread exclusive race, 8-contender capacity-6 pool, concurrent `Idempotency-Key` storm, DEV singleton constraint, Flyway `V1`–`V7`, Faculty recurring all-or-nothing, QR scanner, deactivated JWT `401`, DB scheduler lease)
- **Frontend Jest (`cd frontend && CI=true npm test -- --watchAll=false`)**: **10/10 passed**
- **Frontend Prod Build (`GENERATE_SOURCEMAP=false CI=true npm run build`)**: succeeded, **0 `.map` files**

---

## Local Development

```bash
# 1. Configure environment
cp .env.example .env

# 2. Run via Docker Compose (MySQL 8 + Spring Boot + Nginx)
docker compose up --build -d

# 3. Verify health & readiness
curl -fsS http://localhost/api/health
curl -fsS http://localhost/api/ready
```

For manual setup, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/API.md](docs/API.md), [docs/DATABASE.md](docs/DATABASE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [docs/ALGORITHMS.md](docs/ALGORITHMS.md).

# SlotSync Deployment Guide

> **Live Deployment Status (2026-12-27)**: Deployed publicly on **Railway** (`miraculous-luck` / `production`):
> - Frontend (Nginx 1.27 + React 18 SPA + same-origin `/api/` proxy): `https://frontend-production-81ac1106.up.railway.app`
> - Backend (Java 21 Spring Boot 3.5.7, `prod` profile): `https://backend-production-ba46bcce.up.railway.app`
> - Database: Persistent Railway MySQL 9 (`mysql-volume`), Flyway `V1`–`V7`
> - Email OTP: Brevo HTTPS REST API (`BREVO_API_KEY`, port `443`) — required because Railway Free/Trial/Hobby blocks outbound SMTP ports 25/465/587.

## Local Docker Compose Stack

```bash
cp .env.example .env
# Populate DB_PASSWORD and JWT_SECRET (openssl rand -base64 48)
docker compose up --build -d
```

## Health, Readiness & Security Verification

```bash
curl -fsS https://frontend-production-81ac1106.up.railway.app/healthz
curl -fsS https://frontend-production-81ac1106.up.railway.app/api/health
curl -fsS https://frontend-production-81ac1106.up.railway.app/api/ready
```

- `SWAGGER_ENABLED` defaults to `false` in `prod` (`/v3/api-docs` & `/swagger-ui.html` return `404`).
- `GENERATE_SOURCEMAP=false` prevents `.map` exposure (Nginx also returns `404` on `*.map`).
- Pushing to `origin/main` triggers automatic Railway rebuilds for both `backend` and `frontend`.

## Rollback Strategy
- `V7__audit_hardening.sql` is purely additive (new tables + nullable columns), so rolling back the Railway deployment to commit `1f4224a` requires no destructive DB rollback.
- Take a MySQL snapshot/backup before applying any future destructive migration (`V8+`).

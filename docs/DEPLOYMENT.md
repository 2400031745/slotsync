# SlotSync Deployment Guide

> **Status Note**: Dockerfiles, `docker-compose.yml`, and Nginx configuration are included and ready for deployment. The application has **not** been deployed to a live cloud environment from this workspace, and `docker` CLI is not installed on the local host.

## Prerequisites
- Docker Engine 24+ and Docker Compose v2
- TLS-terminating reverse proxy or ingress (e.g., Caddy, Traefik, Cloudflare, or ALB) for HTTPS in production so `COOKIE_SECURE=true` functions properly

## 1. Configure Environment Secrets

```bash
cp .env.example .env
```

Generate a cryptographically strong `JWT_SECRET`:

```bash
openssl rand -base64 48
```

Populate `.env` with strong values (never commit `.env`):
- `DB_PASSWORD`: strong MySQL root password (or dedicated app user)
- `JWT_SECRET`: output of `openssl rand -base64 48`
- `CORS_ALLOWED_ORIGINS`: exact HTTPS frontend origin(s), e.g. `https://slotsync.yourcampus.edu`
- `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=Strict` (HTTPS only!)
- Optionally `SEED_ENABLED=true`, `BOOTSTRAP_ADMIN_EMAIL`, and `BOOTSTRAP_ADMIN_PASSWORD` for the initial boot, then immediately set `SEED_ENABLED=false`.

## 2. Build & Launch with Docker Compose

```bash
docker compose up --build -d
```

Startup order is enforced by container health checks:
1. `mysql` (`mysql:8.0`) initializes and passes `mysqladmin ping`
2. `backend` runs Flyway migrations (`V1` & `V2`), starts Spring Boot in `prod` profile, and passes `/actuator/health`
3. `frontend` serves the compiled React bundle via Nginx and reverse-proxies `/api/` to `backend:8080`

## 3. Verify Health

```bash
curl -fsS http://localhost/healthz
curl -fsS http://localhost/api/health
docker compose ps
```

## 4. Production Hardening Checklist
- Serve via HTTPS with HSTS enabled
- Keep `SWAGGER_ENABLED=false` (default in `application-prod.yml`)
- Keep `SEED_ENABLED=false` after initial admin bootstrap
- Configure automated daily `mysqldump` backups of volume `mysql_data`
- Forward container logs to centralized observability (Grafana Loki / CloudWatch / ELK)

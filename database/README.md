# Database Directory

SlotSync manages its MySQL 8+ schema exclusively through **Flyway migrations** so schema versions stay strictly synchronized with JPA entities (`spring.jpa.hibernate.ddl-auto=validate`):

- `../backend/src/main/resources/db/migration/V1__init_schema.sql` — 11 normalized tables, foreign keys, unique constraints, CHECK constraints, and performance indexes.
- `../backend/src/main/resources/db/migration/V2__seed_reference_data.sql` — 6 departments, 6 resource categories, 12 campus resources, and full Mon–Sun operating schedules (no hardcoded passwords).

See `../docs/DATABASE.md` for the full ER diagram and index design.

## Local MySQL Setup

```sql
CREATE DATABASE IF NOT EXISTS slotsync
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Provide credentials via environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`). Never commit `.env`.

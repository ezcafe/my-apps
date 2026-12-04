# Tasks — Upgrade PostgreSQL to 19 without data loss

## Implementation Tasks

1. **Pin PostgreSQL 19 in Compose files**
   - Update `image: postgres:latest` to `image: postgres:19` in [docker-compose.yml](file:///Users/ptquang86/ws/my-apps/docker-compose.yml) and [docker-compose-db.yml](file:///Users/ptquang86/ws/my-apps/docker-compose-db.yml).
2. **Add `.backups/` to `.gitignore`**
   - Ensure SQL dump backups are never accidentally committed.
3. **Create `scripts/upgrade-postgres-18-to-19.sh`**
   - Implement pre-flight checks (Docker daemon, stopped `db` container, volume detection failing fast on 0 or >1 `*money_pg_data` matches, credential defaults `POSTGRES_USER`/`POSTGRES_PASSWORD`/`POSTGRES_DB` = `money`, `18/docker` present, `19/docker` absent).
   - Implement split backup from `postgres:18` (using `postgres:19`'s `pg_dumpall --globals-only` + `pg_dump -Fc` over a temporary Docker bridge network) to `.backups/pg18-backup-<timestamp>/` (verifying non-empty dumps).
   - Initialize `postgres:19` on the same volume (`/var/lib/postgresql/19/docker`), restore `globals.sql` with `psql -v ON_ERROR_STOP=1` (stripping bootstrap `CREATE ROLE <user|postgres>;` lines), restore each non-template database with `pg_restore --exit-on-error`, and run post-upgrade verification (PG 19 version, `money_app`/`money_cron` roles, `pgcrypto`/`pg_stat_statements` extensions, user tables).
   - Clean up temporary containers/network on `EXIT` trap, and remove incomplete `/var/lib/postgresql/19/docker` if restore failed before completion (never touching `18/docker`).
4. **Expose npm script in `package.json`**
   - Add `"db:upgrade-pg": "bash scripts/upgrade-postgres-18-to-19.sh"`.

## Test & Verification Plan

1. **Syntax & lint checks:** `bash -n scripts/upgrade-postgres-18-to-19.sh`, `docker compose config -q`, `docker compose -f docker-compose-db.yml config -q`.
2. **Disposable PG 18 → PG 19 upgrade E2E test:**
   - Create a temporary Docker volume `test_pg18_upgrade_vol` with `postgres:18`, run `docker/postgres-init.sql`, create a sample table + rows, stop it.
   - Run `scripts/upgrade-postgres-18-to-19.sh --volume test_pg18_upgrade_vol`.
   - Assert PG 19 boots on `test_pg18_upgrade_vol`, `SELECT version()` reports PostgreSQL 19, roles/extensions exist, sample rows match 100%, and `18/docker` is still intact.
   - Clean up temporary test volume and test backup. Leave live `money_pg_data` untouched for the user to upgrade via `pnpm db:upgrade-pg`.

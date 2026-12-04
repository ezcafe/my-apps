# Analysis — Upgrade PostgreSQL to 19 without data loss

**Result:** done

## Verified Root Cause

1. Both [docker-compose.yml](file:///Users/ptquang86/ws/my-apps/docker-compose.yml#L1-L30) and [docker-compose-db.yml](file:///Users/ptquang86/ws/my-apps/docker-compose-db.yml#L1-L19) use `image: postgres:latest` with volume `money_pg_data:/var/lib/postgresql`.
2. PostgreSQL 19.0 was released on November 19, 2026, and the official `postgres:latest` Docker Hub tag moved from `18.x` to `19.0` on November 20, 2026.
3. Starting with PostgreSQL 18 (`docker-library/postgres` PR #1259), `PGDATA` defaults to a version-specific subdirectory: `/var/lib/postgresql/18/docker` for PG 18 and `/var/lib/postgresql/19/docker` for PG 19.
4. Because `money_pg_data` contains a PG 18 cluster (`18.6`), a `postgres:19` / `postgres:latest` container refuses to initialize over it and exits with code 1, failing `db` healthchecks and blocking `pgbouncer`, `migrate`, and `app`.

## PostgreSQL 19 Compatibility Check

- **[docker/postgres-init.sql](file:///Users/ptquang86/ws/my-apps/docker/postgres-init.sql):**
  - Uses `CREATE EXTENSION IF NOT EXISTS pgcrypto;`, `CREATE EXTENSION IF NOT EXISTS pg_stat_statements;`, `CREATE ROLE money_app ...`, `CREATE ROLE money_cron ...`, and `GRANT CONNECT/USAGE`.
  - All statements are standard SQL and compatible with PostgreSQL 19.
  - Note: `/docker-entrypoint-initdb.d` scripts only run when `PGDATA` (`/var/lib/postgresql/19/docker`) is initialized empty. During a `pg_dumpall` restore, roles (`money_app`, `money_cron`), databases, and extensions are restored directly from the dump.
- **[docker-compose.yml](file:///Users/ptquang86/ws/my-apps/docker-compose.yml#L4-L13) `postgres` flags:**
  - `shared_preload_libraries=pg_stat_statements`, `pg_stat_statements.track=all`, `track_io_timing=on`, `log_min_duration_statement=500`, `shared_buffers=512MB`, `effective_cache_size=1536MB`, `work_mem=16MB`, `max_connections=100` — all remain valid in PG 19.
- **PgBouncer (`edoburu/pgbouncer:latest`) & App (`postgres` `^3.4.9`, `drizzle-orm` `^0.45.4`):**
  - PG 19 forces `standard_conforming_strings = on` (already default since PG 9.1) and logs warnings on MD5 auth (default is `scram-sha-256`). No incompatibilities with `postgres.js` or PgBouncer.

## Upgrade Constraints

- Docker Compose volumes are prefixed by the Compose project name (e.g., `my-apps_money_pg_data`), or named `money_pg_data` if external. Any upgrade script must auto-detect the matching volume(s) rather than hardcoding a single name.
- Both Compose files should pin `postgres:19` (major tag, receives 19.x patches) instead of `postgres:latest` so PostgreSQL 20 does not cause the same outage in the future.
- Zero data loss requires taking a verifiable backup before modifying or creating the PG 19 cluster, and keeping the PG 18 cluster intact until PG 19 is verified healthy.

## References

- PostgreSQL 19.0 Release Notes (Nov 19, 2026): https://www.postgresql.org/about/news/
- Docker Official Image `postgres` 18+ `PGDATA` layout (PR #1259): https://github.com/docker-library/postgres/pull/1259
- `tianon/postgres-upgrade` (`18-to-19`): https://github.com/docker-library/postgres/tree/master

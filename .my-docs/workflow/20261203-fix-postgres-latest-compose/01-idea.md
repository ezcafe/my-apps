# Idea — Fix `postgres:latest` failure in Docker Compose

- **Has UI (tentative):** no
- **Mode / Profile:** simple / lite
- **Sized as:** small change (pinning image tags in Compose files, or upgrading DB volume if requested)

## What happened (verified root cause)

- Both `docker-compose.yml` and `docker-compose-db.yml` use `image: postgres:latest` with `money_pg_data:/var/lib/postgresql`.
- PostgreSQL 19.0 was released on November 19, 2026, and the Docker Official Image `postgres:latest` tag rolled over to 19.0.
- Starting with PostgreSQL 18, `PGDATA` is version-specific (`/var/lib/postgresql/18/docker` for PG 18 vs `/var/lib/postgresql/19/docker` for PG 19).
- Because the existing `money_pg_data` volume holds a PostgreSQL 18 cluster (`18.6`), a `postgres:19` / `postgres:latest` container cannot boot on it and exits, failing the `db` healthcheck and blocking `pgbouncer`, `migrate`, and `app`.

## Goals

- Make `docker compose up` (both `docker-compose.yml` and `docker-compose-db.yml`) start `db` and dependent services (`pgbouncer`, `migrate`, `app`) reliably without breaking on major PostgreSQL releases.
- Preserve existing data in `money_pg_data`.

## Non-goals

- Changing application code, Drizzle schema, or PgBouncer config unless needed.

## Constraints

- `money_pg_data` currently contains a PostgreSQL 18 cluster.
- Any major-version upgrade (18 → 19) requires `pg_dumpall`/restore or `pg_upgrade` — changing the image tag alone will not migrate data.

## References

- PostgreSQL 19.0 release (Nov 19, 2026) & PostgreSQL 18.7 release (Nov 12, 2026): https://www.postgresql.org/about/news/
- Docker Official Image `postgres` 18+ `PGDATA` / volume layout (`/var/lib/postgresql/<major>/docker`, PR #1259): https://github.com/docker-library/postgres/pull/1259

## Open question for user

(You can reply **"just start"** to skip ideation and proceed directly.)

To confirm how you want this fixed: should we **pin both Compose files to PostgreSQL 18** (either `postgres:18` to keep receiving 18.x security patches like 18.7, or exact `postgres:18.7`) so your existing `money_pg_data` volume works as-is, or do you want to **upgrade your local volume to PostgreSQL 19** (`postgres:19`)?

Result: clean

# DB Design Review — Upgrade PostgreSQL to 19 without data loss

- **Stage:** `design-verify-phase` (Isolated DB write duty; Mode `simple`, Has DB `yes`)
- **Targets:** [03-design.md](03-design.md), [04-tasks.md](04-tasks.md), [docker-compose.yml](../../../docker-compose.yml), [docker-compose-db.yml](../../../docker-compose-db.yml), [docker/postgres-init.sql](../../../docker/postgres-init.sql)

## Findings

Zero Critical / zero Major / zero Minor findings. All previous findings are resolved in [03-design.md](03-design.md) and [04-tasks.md](04-tasks.md):

1. **Resolved (was Major #1):** Switched to split `pg_dumpall --globals-only` + `pg_dump -Fc` using `postgres:19` client tools, filtering bootstrap `CREATE ROLE (${POSTGRES_USER}|postgres);` before `psql -v ON_ERROR_STOP=1` and restoring databases with `pg_restore --exit-on-error`. This avoids bootstrap role/database collisions while preserving strict fail-fast restore semantics.
2. **Resolved (was Major #2):** Added an `EXIT` trap that removes only an incomplete `/var/lib/postgresql/19/docker` directory if restore fails before completion, leaving `/var/lib/postgresql/18/docker` untouched and keeping re-runs unblocked.
3. **Resolved (was Minor #1):** Added fail-fast volume detection on 0 or >1 `*money_pg_data` matches (with `--volume <name>` override) and explicit `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` resolution defaulting to `money`.

## External Grounding Checked

- **Docker Official Image (`postgres:18` / `postgres:19`):** Confirmed `PGDATA` defaults to `/var/lib/postgresql/<major>/docker` with `VOLUME /var/lib/postgresql` (`docker-library/postgres` PR #1259, Docker Hub `postgres` docs).
- **PostgreSQL 19 Upgrade & `pg_dumpall`:** Confirmed PostgreSQL 19 (released Nov 19, 2026) requires using PG 19's `pg_dumpall` / `pg_dump` against the older cluster, and forces `standard_conforming_strings = on` (compatible with PG 18 dumps taken via PG 19 tools and `postgres-init.sql`).

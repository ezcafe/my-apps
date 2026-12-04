# Design — Upgrade PostgreSQL to 19 without data loss

**Result:** done

## Overview

1. Pin `image: postgres:19` in both [docker-compose.yml](file:///Users/ptquang86/ws/my-apps/docker-compose.yml) and [docker-compose-db.yml](file:///Users/ptquang86/ws/my-apps/docker-compose-db.yml) so `postgres:latest` never silently breaks on a future major release (e.g. PG 20).
2. Provide a safe, repeatable, zero-data-loss upgrade script (`scripts/upgrade-postgres-18-to-19.sh`) and npm script (`pnpm db:upgrade-pg`) to migrate an existing PG 18 `money_pg_data` volume to PG 19.
3. Verify the upgrade script end-to-end against a disposable test volume (`test_pg18_upgrade_vol`), leaving live `money_pg_data` untouched for the user to trigger via `pnpm db:upgrade-pg`.

## Options Considered

### Option A (Recommended): Split `pg_dumpall --globals-only` + `pg_dump -Fc` backup & `postgres:19` restore

- **Explanation:** Spin up a temporary `postgres:18` container against the existing `money_pg_data` volume (which holds `/var/lib/postgresql/18/docker`), export cluster globals (roles, grants) via `postgres:19`'s `pg_dumpall --globals-only` and each non-template database (e.g. `money`) via `postgres:19`'s `pg_dump -Fc` over a temporary Docker bridge network into a timestamped backup directory `.backups/pg18-backup-<timestamp>/`. Then stop PG 18, initialize a fresh `/var/lib/postgresql/19/docker` cluster inside the *same* `money_pg_data` volume using `postgres:19` (leaving `18/docker` untouched), restore globals with `psql -v ON_ERROR_STOP=1` (filtering out only the pre-existing bootstrap `CREATE ROLE <POSTGRES_USER>;` / `CREATE ROLE postgres;` lines so `ON_ERROR_STOP=1` still catches any real role/grant error), and restore each database using `pg_restore --exit-on-error -d <db>`. If restore fails before completion, an `EXIT` trap removes only the incomplete `/var/lib/postgresql/19/docker` directory (never touching `/var/lib/postgresql/18/docker`) so the script remains safe and re-runnable.
- **Concrete example:**
  ```bash
  # 1. Dump globals + custom-format DBs from PG 18 using PG 19 client tools
  docker run --rm --network "$TMP_NET" -e PGPASSWORD="$POSTGRES_PASSWORD" postgres:19 \
    pg_dumpall --globals-only -h "$TMP_PG18" -U "$POSTGRES_USER" > "$BACKUP_DIR/globals.sql"
  docker run --rm --network "$TMP_NET" -e PGPASSWORD="$POSTGRES_PASSWORD" postgres:19 \
    pg_dump -Fc -h "$TMP_PG18" -U "$POSTGRES_USER" -d "$POSTGRES_DB" > "$BACKUP_DIR/${POSTGRES_DB}.dump"

  # 2. Start temporary PG 19 container on same volume (creates /var/lib/postgresql/19/docker)
  # 3. Restore globals (strip bootstrap superuser CREATE ROLE so ON_ERROR_STOP=1 stays strict)
  grep -Ev "^CREATE ROLE (${POSTGRES_USER}|postgres);" "$BACKUP_DIR/globals.sql" \
    | docker exec -i "$TMP_PG19" psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres

  # 4. Restore database(s) with fail-fast
  docker exec -i "$TMP_PG19" pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$BACKUP_DIR/${POSTGRES_DB}.dump"
  ```
- **Pros:**
  - **Zero-data-loss safety:** Original `/var/lib/postgresql/18/docker` is never modified or deleted, AND a backup (`globals.sql` + `<db>.dump`) is saved on disk.
  - **Strict fail-fast restore:** Avoids `ERROR: role "money" already exists` / `ERROR: database "money" already exists` collisions while keeping `ON_ERROR_STOP=1` and `--exit-on-error` active.
  - **Safe re-runnability:** On any restore failure, the incomplete `19/docker` directory is automatically removed while `18/docker` stays intact.
  - **No `pg_upgrade` edge cases:** Avoids `initdb` checksum mismatches, `shared_preload_libraries` conflicts, and third-party image dependencies.
- **Cons:**
  - Slower than hardlink `pg_upgrade --link` for very large (10+ GB) databases (takes a few seconds for typical local dev DBs).

### Option B: `tianon/postgres-upgrade:18-to-19` (`pg_upgrade --link`)

- **Explanation:** Copy `money_pg_data` to a backup volume, then run `tianon/postgres-upgrade:18-to-19 --link` with `PGDATAOLD=/var/lib/postgresql/18/docker` and `PGDATANEW=/var/lib/postgresql/19/docker`.
- **Concrete example:**
  ```bash
  docker run --rm \
    -v money_pg_data:/var/lib/postgresql \
    -e PGDATAOLD=/var/lib/postgresql/18/docker \
    -e PGDATANEW=/var/lib/postgresql/19/docker \
    tianon/postgres-upgrade:18-to-19 --link
  ```
- **Pros:**
  - Near-instantaneous even for multi-GB databases.
- **Cons:**
  - Relies on a community proof-of-concept image (`tianon/postgres-upgrade`).
  - Hardlinks data files in-place (requires separate volume-to-volume backup copy first).
  - Can fail on `initdb` data-checksum mismatches or `pg_stat_statements` preload differences without extra flags.

### Recommendation

**Option A** is recommended for local/dev `money_pg_data` volumes because it guarantees zero data loss with two independent safety nets (untouched `18/docker` directory + timestamped `.sql` dump) and avoids `pg_upgrade` checksum/extension pitfalls.

## Planned File Changes

- [docker-compose.yml](file:///Users/ptquang86/ws/my-apps/docker-compose.yml): Change `image: postgres:latest` → `image: postgres:19`.
- [docker-compose-db.yml](file:///Users/ptquang86/ws/my-apps/docker-compose-db.yml): Change `image: postgres:latest` → `image: postgres:19`.
- `scripts/upgrade-postgres-18-to-19.sh`: Idempotent, fail-fast (`set -euo pipefail`) upgrade script with:
  - Auto-detection of the Docker volume (`*money_pg_data`), failing fast and listing candidates if multiple volumes match, or explicit `--volume <name>`.
  - Credential resolution: uses `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` from environment variables (defaulting to `money` / `money` / `money` to match `docker-compose.yml` and `docker-compose-db.yml`).
  - Pre-flight checks: verifies Docker is running, Compose `db` container is stopped, `18/docker` exists, and `19/docker` does not already exist.
  - Backup to `.backups/pg18-backup-<timestamp>/` (`globals.sql` + `<db>.dump` per non-template database).
  - Restore into `/var/lib/postgresql/19/docker` with `ON_ERROR_STOP=1` (globals) and `pg_restore --exit-on-error` (databases).
  - Failure rollback: `EXIT` trap removes only the incomplete `/var/lib/postgresql/19/docker` directory if restore did not complete, leaving `/var/lib/postgresql/18/docker` untouched.
  - Post-restore verification: checks `SELECT version()`, roles (`money_app`, `money_cron`), extensions (`pgcrypto`, `pg_stat_statements`), and table row counts.
- [package.json](file:///Users/ptquang86/ws/my-apps/package.json): Add `"db:upgrade-pg": "bash scripts/upgrade-postgres-18-to-19.sh"`.
- `.gitignore`: Ensure `.backups/` is ignored so SQL dumps containing local data are never committed.

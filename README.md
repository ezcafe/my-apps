# Workspace app

Next.js workspace with a shared **shell** and a **Money** finance module (transactions, investments, loans, savings). Auth is Pocket ID (OIDC); data is PostgreSQL via Drizzle.

This README is the runbook: **local development** and **production on a server**. Product and UI docs live under [`docs/`](docs/).

## Requirements

- **Local app:** Node.js `^22.22.2 || ^24.15.0 || >=26` and **pnpm 10+** (Corepack or `npm install -g pnpm@10.5.2`)
- **Database / production stack:** Docker Engine with the Compose plugin
- A [Pocket ID](https://pocket-id.org/docs/guides/oidc-client-authentication) OIDC client (needed to sign in)

Copy [`.env.example`](.env.example) to **`.env`** for both paths. Compose interpolates that file; Next.js loads it too. Never commit real secrets.

---

## Run locally

The app runs on your machine. Docker only starts PostgreSQL.

### 1. Environment

```bash
cp .env.example .env
```

Set at least:

| Variable | Local value |
|----------|-------------|
| `DATABASE_URL` | `postgresql://money_app:<app-password>@localhost:5432/money` |
| `DATABASE_MAINTENANCE_URL` | `postgresql://money_maintenance:<maintenance-password>@localhost:5432/money` |
| `DATABASE_MIGRATION_URL` | `postgresql://money:<owner-password>@localhost:5432/money` for the local migration owner |
| `POSTGRES_PASSWORD` | Generate a separate owner password with `openssl rand -hex 24`. Use it in the migration URL. |
| `MONEY_APP_DB_PASSWORD` / `MONEY_MAINTENANCE_DB_PASSWORD` | Two distinct values, each generated with `openssl rand -hex 24`. Use those values in the matching URLs. |
| `AUTH_SECRET` | `openssl rand -base64 32` |
| `AUTH_URL` / `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |
| `AUTH_POCKET_ID_ISSUER` | Your Pocket ID base URL |
| `AUTH_POCKET_ID_ID` / `AUTH_POCKET_ID_SECRET` | OIDC client id and secret |
| `CRON_SECRET` | Required for every `POST /api/cron/*`. Unset → `503` `CRON_SECRET not configured`. |

In Pocket ID, add redirect URI `http://localhost:3000/api/auth/callback/pocket-id`.

Every cron `POST` needs `Authorization: Bearer $CRON_SECRET` (same as production).

### 2. Database

```bash
pnpm run docker:db
# same as: docker compose -f docker-compose-db.yml up -d
```

This starts Postgres on `localhost:5432` and keeps data in the `money_pg_data` volume. The owner and database are named `money` by default.

Stop it with `pnpm run docker:db:down`. Add `-v` to the Compose `down` command if you also want to wipe the volume.

Do not run this file and the production Compose file at the same time — both bind port `5432` and share the same volume name.

### 3. Install, schema, dev server

```bash
pnpm install
pnpm run db:migrate
pnpm run dev
# or: pnpm run dev:turbo
```

For the database-only Compose setup, after running migrations against an existing volume, apply the runtime passwords before restarting the local app:

```bash
docker compose -f docker-compose-db.yml exec -T db sh /docker-entrypoint-initdb.d/02-role-passwords.sh
```

pnpm only allows native build scripts for packages listed in `pnpm.onlyBuiltDependencies` in `package.json`.

Open [http://localhost:3000](http://localhost:3000). Sign in at `/login`.

Useful while developing:

```bash
pnpm run db:studio          # browse the local DB
pnpm run db:migrate         # apply checked-in migrations
pnpm run db:reset           # wipe local schema (destructive)
```

If `db:migrate` fails because the schema already exists (typical after `db:push`) but `drizzle.__drizzle_migrations` is empty:

```bash
ALLOW_BASELINE_DRIZZLE=1 pnpm run db:baseline -- --through 0023_money_tx_exclude_from_reports
pnpm run db:migrate
```

### Recurrence (local verify)

Create a template under **Money → Settings → Recurrence**, then (secret required):

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $CRON_SECRET" \
  http://localhost:3000/api/cron/money-recurrence
```

The create form offers **Every 5 minutes (dev)** only when `NODE_ENV=development`.

---

## Run on a production server

Use the default [`docker-compose.yml`](docker-compose.yml): Postgres, PgBouncer, a one-shot migrator, and the Next.js production image. The app does not need Node installed on the host.

### 1. Server prerequisites

- Docker Engine + Compose plugin
- Git
- A public hostname (reverse proxy or [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/)) pointing at host port `3000`

Clone the repo onto the server and work from the project root.

### 2. Environment

```bash
cp .env.example .env
```

Generate secrets, then edit `.env`:

```bash
openssl rand -base64 32   # AUTH_SECRET
openssl rand -base64 32   # CRON_SECRET (required for all /api/cron/*)
```

| Variable | Production |
|----------|------------|
| `AUTH_SECRET` | Required. Compose will not start the app without it. |
| `AUTH_POCKET_ID_ISSUER` / `AUTH_POCKET_ID_ID` / `AUTH_POCKET_ID_SECRET` | Required. Compose will not start the app without them. |
| `AUTH_URL` and `NEXT_PUBLIC_APP_URL` | Public **HTTPS** origin, e.g. `https://app.example.com`. Do not leave `http://localhost:3000` behind a tunnel or OIDC redirects break. |
| `CRON_SECRET` | Required for every `POST /api/cron/*`. Unset → `503` `CRON_SECRET not configured`. Wrong or missing Bearer → `401 Unauthorized`. |
| `POSTGRES_USER` / `POSTGRES_DB` | Default to `money`. |
| `POSTGRES_PASSWORD` | Required. Generate a URL-safe migration-owner password with `openssl rand -hex 24`. |
| `MONEY_APP_DB_PASSWORD` / `MONEY_MAINTENANCE_DB_PASSWORD` | Required. Generate separate URL-safe passwords with `openssl rand -hex 24`. |
| `DATABASE_APP_URL_DOCKER` / `DATABASE_MAINTENANCE_URL_DOCKER` | Optional runtime URL overrides. The default URLs connect directly to the database with separate logins. |
| `DATABASE_URL_DOCKER` | Optional migration-owner URL override. Only the migration service uses this connection. |

In Pocket ID, add redirect URI `https://your-app.example/api/auth/callback/pocket-id` (same origin as `AUTH_URL`).

### 3. Start the stack

```bash
docker compose --env-file .env up --build -d
# foreground equivalent: pnpm run docker:up
```

What starts:

1. `db` on host `5432`
2. `pgbouncer` on host `6432` (transaction pooling)
3. `migrate` — applies checked-in Drizzle migrations, then exits
4. `sync-db-passwords` — applies the two runtime role passwords to the Compose database, including existing volumes
5. `app` on host `3000` — starts after the password sync succeeds

Check it:

```bash
docker compose --env-file .env ps
docker compose --env-file .env logs -f app
```

On Raspberry Pi OS Lite, check PostgreSQL first if Compose reports that `db` is unhealthy.

```bash
docker compose --env-file .env logs --tail=100 db
docker inspect --format 'exit={{.State.ExitCode}} oom={{.State.OOMKilled}}' "$(docker compose --env-file .env ps -aq db)"
```

The stack uses PostgreSQL 18 and waits for its TCP listener before starting dependent services. If the log reports data from an older PostgreSQL major version, keep the volume and upgrade the cluster or restore a backup into PostgreSQL 18.

Runtime connections use PostgreSQL directly. Host migration tools can use `localhost:5432` (Postgres) or `localhost:6432` (PgBouncer).

Stop:

```bash
pnpm run docker:down
# or: docker compose --env-file .env down
```

### 4. Updates

```bash
git pull
docker compose --env-file .env up --build -d
```

Compose applies migrations and syncs both runtime role passwords before starting the app. Keep the existing database volume and its owner password when upgrading.

### 5. Cron jobs (all features)

Schedule from the **host** (the app image has no cron). Every job is `POST` with `Authorization: Bearer $CRON_SECRET`. Set `APP_URL` to your public origin, or `http://127.0.0.1:3000` if the app is only reachable on the server. Prefer a root-only env file for `CRON_SECRET` if you do not want it in crontab.

| Path | Purpose |
|------|---------|
| `/api/cron/money-recurrence` | Post due Money recurrence templates |
| `/api/cron/loan-reminders` | Send due loan push reminders |
| `/api/cron/investment-quotes` | Refresh Yahoo quotes for instruments |
| `/api/cron/db-housekeeping` | Prune rate-limit rows, expired import previews, old baby quick-care rows |

Suggested crontab for a UTC scheduler (edit times to fit your deployment):

```cron
CRON_SECRET=your-generated-secret
APP_URL=https://your-app.example
CRON_TZ=UTC

5 0 * * * curl -sS -f -X POST -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/money-recurrence" >> /var/log/money-recurrence-cron.log 2>&1
*/5 8-23 * * * curl -sS -f -X POST -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/loan-reminders" >> /var/log/loan-reminders-cron.log 2>&1
*/15 * * * * curl -sS -f -X POST -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/investment-quotes" >> /var/log/investment-quotes-cron.log 2>&1
0 3 * * * curl -sS -f -X POST -H "Authorization: Bearer $CRON_SECRET" "$APP_URL/api/cron/db-housekeeping" >> /var/log/db-housekeeping-cron.log 2>&1
```

**Per-job notes**

- **Money recurrence** — Each run creates **at most one transaction per template** and advances the schedule (missed slots are skipped, not backfilled). Success body: `{ "processed": n, "generated": n, "errors": [] }`.
- **Loan reminders** — Set `LOAN_REMINDER_TIME_ZONE` on the app to match the scheduler timezone (default `UTC`). The five-minute schedule starts at 08:00 in that timezone. Each endpoint gets at most one recorded success per installment per UTC day. Transient failures retry after 5, 15, and 30 minutes within the same delivery window. Configure VAPID before enabling the schedule. Success body: `{ "dueCount", "installmentsMarked", "pushSent", "pushFailed" }`. The marked count covers installments with a newly recorded successful endpoint delivery.
- **Investment quotes** — Refreshes Yahoo quotes for active instruments. Success body: `{ "data": { "updated": n } }`.
- **DB housekeeping** — Prunes stale operational rows. Details and manual SQL: [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md). Success body includes `rateLimitDeleted`, `importPreviewsPruned`, `babyQuickCareDeleted`, `appleWalletIssueTokensDeleted`.

**Loan reminder rollout**

1. Pause the existing reminder schedule and drain in-flight workers. Migrate the database and deploy the new worker before activating the five-minute schedule.
2. Set the scheduler timezone and `LOAN_REMINDER_TIME_ZONE` to the same IANA timezone. Confirm that same-day reminders marked by the old worker stay suppressed. Verify that later scheduled invocations pick up queued and failed deliveries.
3. Restrict push egress to default-port HTTPS for `fcm.googleapis.com`, `updates.push.services.mozilla.com`, and provider-managed regional hosts under `push.apple.com` and `notify.windows.com`. The app also blocks redirects. Verify egress cannot reach private addresses.
4. When rolling back to the old worker, leave reminders paused until the next UTC day unless the same-day delivery records have been reconciled with the old worker's installment markers.

Verify one job:

```bash
curl -sS -X POST \
  -H "Authorization: Bearer $CRON_SECRET" \
  "$APP_URL/api/cron/money-recurrence"
```

| Symptom | Likely cause |
|---------|----------------|
| `401 Unauthorized` | Wrong or missing Bearer token on the curl (app has `CRON_SECRET` set) |
| `503` + `CRON_SECRET not configured` | `CRON_SECRET` unset in the app env |
| `503` + `db_unavailable` | Postgres / PgBouncer not reachable (money, loans, housekeeping) |
| `"generated": 0` | No active Money template with `nextRunAt <= now` |
| `"pushSent": 0` | No due installments, or VAPID / push not configured |

API inventory (all four paths): [`docs/API.md`](docs/API.md). Feature tips: [`features/loans/README.md`](features/loans/README.md), [`features/investment/README.md`](features/investment/README.md).

---

## Commands

| Command | When |
|---------|------|
| `pnpm run docker:db` / `docker:db:down` | Local Postgres only |
| `pnpm run docker:up` / `docker:down` | Full production-style stack |
| `pnpm run dev` / `dev:turbo` | Local Next.js (webpack / Turbopack) |
| `pnpm run build` / `pnpm start` | Production Node on the host (you still need Postgres) |
| `pnpm run lint` / `typecheck` / `test` | Checks |
| `pnpm run db:generate` | Create a Drizzle migration |
| `pnpm run db:push` | Push schema in **dev** (no migration file) |
| `pnpm run db:migrate` | Apply migrations |

Prefer Compose on a server. `pnpm run build && pnpm start` is only useful if you already run PostgreSQL yourself.

---

## Docs

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — shell vs feature layers, Money bootstrap
- [`docs/ADDING_A_FEATURE.md`](docs/ADDING_A_FEATURE.md) — shipping a new product area
- [`docs/DESIGN_GUIDE.md`](docs/DESIGN_GUIDE.md) — UI tokens and primitives (mandatory for UI work)
- [`docs/setup-apple-wallet.md`](docs/setup-apple-wallet.md) — Apple Wallet / PassKit certs + HTTPS for Baby Care lock-screen notify
- [`docs/API.md`](docs/API.md) / [`docs/openapi.yaml`](docs/openapi.yaml) — personal Bearer tokens (`mny_…`); create them under **Settings → API tokens**
- [`features/money/README.md`](features/money/README.md) — Money server/client conventions

Shell nav is [`lib/features/registry.ts`](lib/features/registry.ts), not `app-shell.tsx`.

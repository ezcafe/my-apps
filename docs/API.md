# HTTP API for automation and Postman

In-app tutorial: sign in and open **Help** (`/help`). When the API surface changes, update this file and [`lib/api-help-content.ts`](../lib/api-help-content.ts) together.

The workspace app exposes **GraphQL** (primary) and **REST** endpoints. The web UI uses session cookies; external clients use **personal API tokens**.

## Base URL

Set `AUTH_URL` in `.env` (e.g. `http://localhost:3000` in development).

## Authentication

### Browser (web app)

Session cookie from Pocket ID / NextAuth after signing in at `/login`.

### Automation / Postman

1. Sign in to the app and open **Settings → API tokens**.
2. Create a token (bound to one workspace). Toggle **Money** and/or **Baby Care** app access. Copy the secret once (`mny_…`; legacy `sav_…` / `inv_…` still exist for older apps).
3. Send on every request:

```http
Authorization: Bearer mny_<secret>
```

Token management routes (`/api/tokens`) require a **session** only — you cannot create or revoke tokens with a Bearer token.

### Scopes

| Scope | Allows |
|-------|--------|
| `read` | GraphQL queries, read-only REST |
| `write` | GraphQL mutations, CSV import REST |

Tokens without `write` receive `403` on mutations and import routes.

### Workspace binding

Each token is tied to a single `workspace_id` and `appKey` at creation. You do not need per-app workspace cookies when using Bearer auth.

## GraphQL

| App | Endpoint |
|-----|----------|
| Money | `POST /api/graphql` (aliases: `/savings`, `/investment`, `/loans`) |
| Baby Care | `POST /api/graphql/baby` — see [`docs/BABY_API.md`](BABY_API.md) (session or Bearer `mny_…` with Baby app grant) |

**POST only.** Cookie/session requests require a matching `Origin` (CSRF). Bearer API tokens skip Origin checks. Auth is resolved once per request (shared with rate limiting).

**Content-Type:** `application/json`

Guards: max depth 10, max tokens 1000, max aliases 15; introspection disabled in production.

The `moneyBootstrap`, `moneyWorkspaceState`, `loansBootstrap`, and `investmentBootstrap` fields require a browser session. Bearer integrations can use their authorized workspace queries. Money GraphQL checks current access on every operation, including repeat reads.

Money example:

```bash
curl -sS "$AUTH_URL/api/graphql" \
  -H "Authorization: Bearer mny_YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"query { moneyAccounts { id name } }"}'
```

Export the schema for Postman:

```bash
npm run api:export-schema
# → docs/money.graphql
```

In Postman: **New → GraphQL**, import `docs/money.graphql`, set Authorization → Bearer Token.

### Database roles (production)

Use separate credentials for PostgreSQL 16 or newer:

- `DATABASE_URL` uses `money_app`, a non-owner login with row security enforced.
- `DATABASE_MAINTENANCE_URL` uses `money_maintenance`, a non-owner login that can assume the restricted `money_cron` role for individual maintenance transactions.
- `DATABASE_MIGRATION_URL` uses the migration owner. Keep it out of the running app.

Migration `0053` provisions the maintenance role, revokes web membership in `money_cron`, and replaces broad maintenance grants with grants for the audited operations. New maintenance callers need explicit grants. Set login passwords through your secret manager and an administrative connection. For a self-managed deployment, `psql`'s `\password` command sets passwords without including them in SQL history.

Before upgrading, provision and verify the two runtime credentials in staging. Check that the web role owns no protected tables and cannot assume `money_cron`, directly or through another role. Verify that a web transaction without an authorized workspace cannot see scoped financial data. Verify the maintenance login can assume `money_cron` and run each configured maintenance task. Rotate any legacy default password outside the application rollout. For an existing Compose database volume, pause app and cron traffic, run migrations, then use `docker compose exec db sh /docker-entrypoint-initdb.d/02-role-passwords.sh` to install the configured local credentials before starting the app.

### Recurrence generation

Send the template's exact `nextRunAt` as `expectedNextRunAt` with `moneyRecurrenceGenerate`. If a response is lost, retry with the same value. A stale value returns `CONFLICT`. Refresh the template before starting another generation. Do not derive past scheduled slots from editable transaction dates. Before migration `0054`, pause recurrence cron and manual generation, then drain old app instances. Resume generation only from versions that write the scheduled slot.

Use this read-only inventory query to review historical collisions before or after migrating. Treat results as candidates for review because old transaction dates can have been edited.

```sql
SELECT workspace_id, recurrence_source_id, occurred_at, count(*) AS postings
FROM money_transaction
WHERE recurrence_source_id IS NOT NULL
GROUP BY workspace_id, recurrence_source_id, occurred_at
HAVING count(*) > 1;
```

## REST

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| `GET` | `/api/workspace/list?app=money` | Session or Bearer | List workspaces (session typical) |
| `POST` | `/api/money/import/preview` | Bearer + write | Multipart CSV preview |
| `POST` | `/api/money/import/commit` | Bearer + write | Commit import. Optional `Idempotency-Key` |
| `POST` | `/api/money/import/abandon` | Bearer + write | Discard preview |
| `POST` | `/api/money/import/{kind}` | Bearer + write | Direct CSV row import |
| `GET` | `/api/money/export/{kind}` | Bearer + read | Buffered CSV export (path kind only). Oversize → `413` / `export_too_large` |
| `GET` | `/api/money/export/all` | Bearer + read | ZIP of all Money kind CSVs. Any kind over cap → whole `413` / `export_too_large` |
| `POST` | `/api/money/import/all/preview` | Bearer + write | Multipart ZIP preview (`file`). Missing kind = skip+warn; unknown filename = reject |
| `POST` | `/api/money/import/all/commit` | Bearer + write | Ordered multi-kind commit. Optional `Idempotency-Key`. Stop on first hard-fail; earlier kinds stay |
| `POST` | `/api/baby/import/preview` | Bearer + write | Stash Baby import preview. Body: `{ type, rows }` **or** `{ type, csv }` (header keys = field defs). Validates rows; max 50k |
| `POST` | `/api/baby/import/commit` | Bearer + write | Commit Baby import. Optional `Idempotency-Key` |
| `POST` | `/api/baby/import/abandon` | Bearer + write | Discard Baby preview |
| `GET` | `/api/baby/export/{kind}` | Bearer + read | Baby CSV export (path kind only). Oversize → `413` / `export_too_large` |
| `GET` | `/api/baby/export/all` | Bearer + read | ZIP of all Baby kind CSVs |
| `POST` | `/api/baby/import/all/preview` | Bearer + write | Multipart ZIP preview |
| `POST` | `/api/baby/import/all/commit` | Bearer + write | Ordered multi-kind commit. Optional `Idempotency-Key` |
| `POST` | `/api/loans/import/preview` | Bearer + write | Stash Loans import preview. Body: `{ type, rows }` **or** `{ type, csv }`. Validates rows; max 50k |
| `POST` | `/api/loans/import/commit` | Bearer + write | Commit Loans import. Optional `Idempotency-Key` |
| `POST` | `/api/loans/import/abandon` | Bearer + write | Discard Loans preview |
| `GET` | `/api/loans/export/{kind}` | Bearer + read | Loans CSV export (path kind only). Oversize → `413` / `export_too_large` |
| `GET` | `/api/loans/export/all` | Bearer + read | ZIP of all Loans kind CSVs |
| `POST` | `/api/loans/import/all/preview` | Bearer + write | Multipart ZIP preview |
| `POST` | `/api/loans/import/all/commit` | Bearer + write | Ordered multi-kind commit. Optional `Idempotency-Key` |
| `GET` | `/api/investment/export/instruments` | Bearer + read | Instruments CSV (no quote cache) |
| `GET` | `/api/investment/export/trade-journal` | Bearer + read | Trade journal CSV |
| `GET` | `/api/investment/export/all` | Bearer + read | ZIP of `instruments.csv` + `trade-journal.csv` (Import all = statement wizard UI only) |
| `POST` | `/api/cron/money-recurrence` | `Bearer $CRON_SECRET` (required all envs) | Process due recurrence templates |
| `POST` | `/api/cron/loan-reminders` | `Bearer $CRON_SECRET` (required all envs) | Due loan push reminders |
| `GET` | `/api/savings/activities` | Bearer `sav_` + read | List savings activities |
| `POST` | `/api/savings/activities` | Bearer `sav_` + write | Create savings activity |
| `GET/PATCH/DELETE` | `/api/savings/activities/{id}` | Bearer `sav_` | Read/update/delete activity |
| `GET` | `/api/investment/activities` | Bearer `inv_` + read | List investment activities (session: same-origin) |
| `POST` | `/api/investment/activities` | Bearer `inv_` + write | Create investment activity (session: same-origin). Optional `Idempotency-Key` |
| `GET/PATCH/DELETE` | `/api/investment/activities/{id}` | Bearer `inv_` | Read/update/delete (session: same-origin) |
| `POST` | `/api/cron/investment-quotes` | `Bearer $CRON_SECRET` (required all envs) | Refresh a bounded batch of due instrument quotes, history, and currency rates |
| `POST` | `/api/cron/db-housekeeping` | `Bearer $CRON_SECRET` (required all envs) | Prune rate-limit rows, expired Money/Baby/Loans import previews, old baby quick-care replays |
| `GET` | `/api/tokens` | Session only | List your tokens |
| `POST` | `/api/tokens` | Session only | Create token |
| `DELETE` | `/api/tokens/{id}` | Session only | Revoke token |

The quote worker claims up to 24 due instruments per run. Schedule it every 15 minutes and verify that the first backfill completes after migrating. Portfolio queries read stored quotes and currency rates, and accept valid date ranges up to 1,826 days inclusive. Cross-currency values can be incomplete until the corresponding rate is stored.

Multipart Money CSV and Money, Baby, and Loans ZIP previews check both the file size and the total request size. The request cap is the file limit plus 256 KiB for form fields and framing. Set the ingress cap to accommodate the largest enabled import, and verify it against a staging upload without a `Content-Length` header. Oversized requests rejected by the application use the usual `bad_request` envelope.

OpenAPI description: [`docs/openapi.yaml`](openapi.yaml) — import into Postman via **Import → OpenAPI**.

## Error envelope

REST errors use JSON:

```json
{ "error": "Human message", "code": "unauthorized" }
```

Common codes: `unauthorized`, `forbidden`, `bad_request`, `not_found`, `db_unavailable`, `export_too_large` (`413`).

GraphQL errors use standard `errors[].message` with `extensions.code` (e.g. `UNAUTHORIZED`, `FORBIDDEN`).

## Security

- Use HTTPS in production; never commit tokens or put them in client-side code.
- Revoke compromised tokens in Settings immediately.
- Prefer read-only tokens when automation only needs to export data.

# Performance checks (initial load)

Use this doc to verify regressions after changes that affect bundles, data fetching, or DB indexes.

## Frontend

1. **Production build**:

   ```bash
   npm run build
   ```

   Next 16 Turbopack no longer prints First Load JS in the CLI route table. Use `npm run analyze` or sum `.next/server/app/**/page_client-reference-manifest.js` chunk files.

   Baseline (2026-08-09 production build, gzip):

   | Route | Client chunks (gzip) | Notes |
   |-------|----------------------|--------|
   | Shared root + polyfill | ~168 kB | All routes |
   | `/login` | ~16 kB page + root | Static, no shell SessionProvider |
   | `/settings` | ~33 kB page + root | Shell + settings widgets |
   | `/money/insights` | ~97 kB page + root | ATF card shells in initial chunk; visx charts stay separate dynamics |

2. **Bundle analyzer** (optional treemap):

   ```bash
   npm run analyze
   ```

3. **Chrome DevTools → Performance / Lighthouse** (mobile + desktop):

   - LCP, TBT, and **JS transfer size** for `/login`, `/settings`, `/money/new` (signed-in `/` redirects here), and `/money/insights`.
   - Compare **number of requests** before first meaningful paint on Money tabs.
   - **SSR hydration check:** on a cold load of `/money` (signed in), document/RSC work should seed bootstrap + page-1 transactions via **direct service calls** — Network should **not** show loopback `POST /api/graphql` for `MoneyBootstrap` / `MoneyTransactions` during SSR. After hydrate, the client should **not** immediately re-request the same React Query keys while `staleTime` holds (30s default; bootstrap 5m). Repeat for `/money/insights` (`MoneyAnalyticsAtf` seed in parallel with bootstrap lookups; no overview until “More insights”), `/loans`, `/investments`, `/investments/insights`.
   - **HTML payload:** money layout dehydrates bootstrap + chart lookups only; `/money/insights` dehydrates `MoneyAnalyticsAtf` only (no duplicated bootstrap JSON). `/investments` layout dehydrates Money + investment bootstrap; `/investments/insights` dehydrates `investmentInsightsAtf` only (no open activities); `/loans/insights` dehydrates `loansInsightsAtf` only; `/investments` home dehydrates the investment ledger.
   - **Timezone sync:** first Money visit in a tab may `PATCH /api/workspace/timezone` after idle; later navigations in that tab should skip the PATCH when the IANA zone is unchanged. It must **not** run in the first milliseconds after hydrate (competes with ATF chart chunks).
   - **Settings:** `/settings` should not refetch `/api/workspace/list` on mount when SSR passed `initialWorkspaces`.
   - **Mutation check:** after create/edit transaction or loan pay, lists/KPIs update via React Query invalidate — no full page reload.

## Backend / API

SSR page seeds call [`lib/money-ssr-seed.ts`](../lib/money-ssr-seed.ts) (Postgres services + `runInWorkspace`). Browser navigations and mutations still use GraphQL:

1. **Money bootstrap** (client refetch / other clients):

   - `POST /api/graphql` — operation `MoneyBootstrap`
   - Measure p50/p95 latency with realistic auth + data volume.

2. **Analytics** (slim ATF + expand + parallel lazy sections):

   - SSR: workspace id is resolved first, then **ATF aggregates run in parallel** with full bootstrap lookups (accounts/categories/tags + usage counts).
   - `POST /api/graphql` — **`MoneyAnalyticsAtf`** (summary + spend pie; SSR-seeded for the default month)
   - `POST /api/graphql` — **`MoneyAnalyticsInsights`** (overview + full distribution; only after “More insights”)
   - `POST /api/graphql/investment` — **`InvestmentInsightsAtf`** (SSR-seeded on `/investments/insights`)
   - `POST /api/graphql/investment` — **`InvestmentInsightsMore`** (only after “More insights”)
   - `POST /api/graphql/loans` — **`LoansInsightsAtf`** (SSR-seeded on `/loans/insights`)
   - `POST /api/graphql/loans` — **`LoansInsightsMore`** (only after “More insights”)
   - `POST /api/graphql` — `MoneyAnalyticsBudgets`, `MoneyAnalyticsSankey`, `MoneyAnalyticsLeaders` (lazy, in-view)
   - `POST /api/graphql` — `MoneyTransactions` (transactions table)

   Legacy ops (`MoneyAnalyticsDashboard`, `MoneyAnalyticsSummary`, `MoneyAnalyticsOverview`, `MoneyAnalyticsDistribution`) remain available for ledger tabs and tests.

3. **Other heavy endpoints**:

   - `POST /api/graphql` — `moneyBudgets`, form/list lookups as needed

   Use `EXPLAIN (ANALYZE, BUFFERS)` on the underlying queries when tuning indexes. See [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html).

## GraphQL hardening (per pod)

| Mechanism | Config |
|-----------|--------|
| Response cache | Private Money responses are uncached at the server so each operation passes current authorization. GraphQL parsing and validation caching remain enabled. |
| Rate limit | `MONEY_GRAPHQL_RPM` (default 60/min per `userSub`, else trusted IP); falls back to in-memory buckets if DB unreachable (not fail-open) |
| Query guards | max depth 10, max tokens 1000, max aliases 15 (`graphql-armor`) |
| CSRF | POST-only; cookie sessions require matching `Origin` |
| DB pool | `PG_POOL_MAX` (default 10), `statement_timeout` 5 s |
| Balances | Incremental updates in app code. Check one workspace with the [read-only balance report](#balance-report). |

Money Command Reports reads its five sections in one GraphQL operation per workspace and filter set. A section error leaves successful sections visible. Filter changes cancel obsolete browser requests. Use the operation name `MoneyCommandReports` to compare request counts and timings in DevTools.

### Balance report

Set `DATABASE_URL` to the `money_app` login for the intended database. Pass the UUID of one workspace you are authorized to review.

```bash
pnpm db:recompute-balances <workspace-uuid>
```

The command reads one consistent snapshot on schema 0056 or 0057. It compares each stored balance with the opening balance, posted activity, and adjustments when those amounts are known. It reports unclear legacy history as `needs_review`. The JSON includes internal IDs and exact amounts as decimal strings. Treat it as financial data.

| Exit code | Meaning |
| --- | --- |
| `0` | All reviewed balances match. |
| `2` | A balance differs or history needs review. |
| `1` | The report could not run. Check the workspace UUID, database login, or migration status. |

### Server-Timing

Successful GraphQL responses include a `Server-Timing` header, e.g. `gql;desc="MoneyAnalyticsAtf";dur=42.3`. Inspect in Chrome DevTools → Network → response headers. Operations slower than 500 ms are logged as `[graphql] slow operation …`.

### Load smoke (local)

With the dev server running (include Origin for cookie-less smoke if testing CSRF paths):

```bash
npx autocannon -c 100 -d 30 -m POST \
  -H "Content-Type: application/json" \
  -b '{"query":"query { __typename }"}' \
  http://localhost:3000/api/graphql
```

Expect fast 429s at `-c 500` when rate limit is hit; repeat requests should hit the response cache after the first miss.

## Environment knobs

| Variable | Default | Purpose |
|----------|---------|---------|
| `PG_POOL_MAX` | `10` | Max Postgres connections per Node process |
| `PG_MAINTENANCE_POOL_MAX` | `3` | Max connections in the separate maintenance pool per Node process |
| `MONEY_GRAPHQL_RPM` | `60` | GraphQL requests per minute per user or IP |
| `TRUSTED_PROXIES` | unset | When set, `x-forwarded-for` is used for rate-limit principals |
| `CRON_SECRET` | required | Bearer secret for all `/api/cron/*` routes |

## Out of scope (follow-up)

- PgBouncer / managed Postgres pooler (required for true 100k concurrent)
- Redis-backed shared response cache (cache hits across pods)
- Edge caching of authenticated page HTML
- Pointing Compose PgBouncer at `money_app` (needs multi-user auth list)
## Database housekeeping jobs

Prefer the app cron (same auth as other crons):

```bash
curl -sS -X POST "$AUTH_URL/api/cron/db-housekeeping" \
  -H "Authorization: Bearer $CRON_SECRET"
```

That route deletes stale `security_rate_limit` rows, expired `money_import_preview` / `baby_import_preview` / `loans_import_preview` rows, and old `baby_quick_care_request` rows (TTL via `BABY_QUICK_CARE_TTL_HOURS`, default 168).

Equivalent SQL (manual / `pg_cron`):

```sql
DELETE FROM security_rate_limit
WHERE bucket_start < now() - interval '1 hour';

DELETE FROM money_import_preview
WHERE expires_at < now();

DELETE FROM baby_import_preview
WHERE expires_at < now();

DELETE FROM loans_import_preview
WHERE expires_at < now();
```

## pg_stat_statements quick checks

After enabling `pg_stat_statements`, list top heavy queries:

```sql
SELECT
  query,
  calls,
  total_exec_time,
  mean_exec_time,
  rows
FROM pg_stat_statements
ORDER BY total_exec_time DESC
LIMIT 20;
```

## Partitioning thresholds (watch list)

- Consider partitioning `money_transaction` by `occurred_at` when table size exceeds ~10M rows or autovacuum falls behind.
- Consider partitioning `audit_event` by `created_at` when retention exceeds ~50M rows.
- Keep unpartitioned tables until one of these thresholds is hit; partitioning adds migration and query complexity.

## Database migrations

After pulling changes, apply new migrations (e.g. `0012_money_perf_indexes.sql`) so index definitions exist in your database.

## References

- [Next.js dynamic import](https://nextjs.org/docs/app/api-reference/functions/dynamic)
- [Next.js optimizePackageImports](https://nextjs.org/docs/app/api-reference/config/next-config-js/optimizePackageImports)
- [Yoga response cache](https://the-guild.dev/graphql/yoga-server/docs/features/response-caching)
- [PostgreSQL multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
- [PostgreSQL statement_timeout](https://www.postgresql.org/docs/current/runtime-config-client.html#GUC-STATEMENT-TIMEOUT)

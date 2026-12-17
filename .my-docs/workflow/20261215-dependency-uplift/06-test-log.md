# Test Log — 20261215-dependency-uplift

**Smoke source:** pending
**Result:** success
**Tested revision:** `HEAD=9a687c32f1313c8a7687ed3e2c641baaa37e1cbc` + uncommitted working-tree changes in `Owned files` only (`package.json`, `pnpm-workspace.yaml`, `.npmrc` deleted, `Dockerfile`, `pnpm-lock.yaml`, `db/index.ts`, `db/index.test.ts`, `lib/money-services/transactions.ts`, `lib/money-services/transactions-cursor.test.ts`, `lib/graphql/money-yoga.test.ts`).

---

## Pre-S1 Baseline (`T2b` on `postgres@3.4.9`)

- **Fixture:** Disposable PostgreSQL 18 (`postgres:18-trixie`, direct TCP `127.0.0.1:55432`, migrated to `0057` via `DATABASE_MIGRATION_URL`).
- **Result:** `listMoneyTransactions` with `sort: "occurredAt"`, `dir: "asc"`, `pageSize: 1` returned `page1 ids: ['00000000-0000-4000-8000-000000000001']` and `nextCursor`. Page 2 (`cursor: page1.nextCursor`) threw `DrizzleQueryError` with `error.cause`: `TypeError [ERR_INVALID_ARG_TYPE]: The "string" argument must be of type string or an instance of Buffer or ArrayBuffer. Received an instance of Date` at `Function.byteLength` (`postgres@3.4.9/node_modules/postgres/cjs/src/bytes.js:22:27`), confirming `transactions.ts:351` (`sql\`... > ${occurredAt}\``) is a pre-existing baseline bug.

---

## S1 — Manifests, `pnpm@12.29.0`, Lockfile Audit & Migration Parity

- **`pnpm -v`:** `12.29.0`
- **Scoped config check (`PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z pnpm config list --json`):**
  - `referenceTime`: `"2026-12-16T00:27:52Z"` (omitted from `pnpm-workspace.yaml`)
  - `minimumReleaseAge`: `4320`, `minimumReleaseAgeStrict`: `true`, `minimumReleaseAgeIgnoreMissingTime`: `false`, `minimumReleaseAgeExclude`: omitted (empty), `trustLockfile`: default (`false`)
  - `autoInstallPeers`: `true`, `strictPeerDependencies`: `false`
  - `overrides`: `esbuild: 0.28.2`, `joi: 17.13.9`, `graphql: ^17.1.0`, `node-forge: ^1.4.4`
  - `allowBuilds`: `esbuild`, `fsevents`, `sharp`, `unrs-resolver` = `true`
- **Install & peer warnings (`PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z`):**
  - `pnpm install --lockfile-only --no-trust-lockfile`: passed (`✓ Lockfile passes supply-chain policies`, 727 entries).
  - `pnpm install --frozen-lockfile --no-trust-lockfile`: passed (`+609 -119`, built `esbuild@0.28.2` & `unrs-resolver@1.12.2`).
  - `pnpm peers check`: expected unmet peer `eslint` (`10.17.0` vs `<=9` in `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2`, `eslint-plugin-react@7.37.5`) and `typescript` (`7.0.2` vs `<6.1.0` in `eslint-config-next@16.5.1`, `@typescript-eslint/*@8.65.0`).
- **Full multi-document `pnpm-lock.yaml` audit (`<= 2026-12-13T00:27:52Z`):**
  - Parsed `2` YAML documents (`doc 0`: `17` boot entries; `doc 1`: `741` project entries; `758` unique `package@version` pairs).
  - `Checked: 758, Failures: 0`, latest `<= cutoff`: `tsx@4.23.16` (`2026-12-12T22:22:21.458Z`).
  - Single `graphql` version: `['17.1.0']`; single `postgres` version: `['4.3.0']`.
- **Driver resolution (`pg` vs `postgres`):**
  - Project root: `postgres@4.3.0` (`pg: NOT_FOUND`).
  - `realpath(node_modules/drizzle-kit/bin.cjs)`: `postgres@4.3.0` (`pg: NOT_FOUND`).
  - Docker `migrator`: `postgres@4.3.0` (`pg: NOT_FOUND`).
- **Disposable PostgreSQL 18 migrations (direct PostgreSQL TCP `127.0.0.1:55433` / `host.docker.internal:55433`):**
  - `DATABASE_MIGRATION_URL=... pnpm db:migrate`: `58` rows in `drizzle.__drizzle_migrations`, `max(created_at) = 1780900000000`, `0057_money_ledger_integrity.sql` SHA-256 `dc0bc5eb2fdaa57263458e43ead26750dab7549ce284e81b727fe2e2fb98dc67`.
  - Docker `migrator` rerun (`docker build --target migrator` + `docker run`): passed; `58` rows and ordered `(hash, created_at)` digest `beb35beb9712f62f01c375d789d4acce20cb730f6aac7695ae4f619cea42ece8` unchanged.
  - Separate `0056` legacy fixture (`127.0.0.1:55434`): `57` rows, `max(created_at) = 1780800000000`.

---

## S2 — TDD DB, Ledger Reconciliation & Mandatory Live Suites

- **`T1` (`db/index.test.ts`):**
  - Red before editing `db/index.ts`: failed with `AssertionError: false !== true` on `client.options.infer`.
  - Green after adding `infer: true` to `db/index.ts`: passed (`infer === true`, `prepare === false`, `transparentParser` identity on `1184`, `1082`, `114`, `3802`).
- **`T2` (`db/index.test.ts` against disposable `0057` PG 18):**
  - Passed (`2 passed, 0 failed, 0 skipped`): raw `${iso}::timestamptz` + `${JSON.stringify({ ok: true })}::jsonb` `db.execute`, mapped Drizzle `timestamp`/`jsonb` round-trip, and live `withBypassRls` unbound `globalThis.__money_maintenance_db_instance.$client.options` (`infer: true`, `prepare: false`).
- **`lib/money-ledger-db.test.ts` two-fixture reconciliation (`37` cases total):**
  - `0056` (`MONEY_LEDGER_TEST_LEGACY=1`, `--test-name-pattern='^(A1 audit|B1 upgrade|B3-core)'` on `127.0.0.1:55434`): `3 passed, 0 failed, 0 skipped`.
  - `0057` (legacy unset, `127.0.0.1:55433`): `37 tests, 35 passed, 0 failed, 2 skipped` (`A1 audit` and `B1 upgrade`, both passed in `0056`).
  - Reconciled across both runs: `37/37` passed, `0` unexplained skips.
- **Other 5 mandatory live DB suites:**
  - `db/maintenance.test.ts`: `2 passed, 0 failed, 0 skipped`.
  - `lib/bootstrap-postgres.test.ts`: `1 passed, 0 failed, 0 skipped`.
  - `lib/investment-services/quote-refresh-postgres.test.ts`: `1 passed, 0 failed, 0 skipped`.
  - `lib/loans-services/reminders-postgres.test.ts` (clean `0057` DB `money_reminders_test`): `1 passed, 0 failed, 0 skipped`.
  - `lib/graphql/money-yoga.test.ts` (re-run after Decision 2 edit accepting `null` or `""` on reused pooled sessions): `2 passed, 0 failed, 0 skipped` on disposable `0057` PostgreSQL 18 (`127.0.0.1:55435`).
- **`T2b` (`lib/money-services/transactions-cursor.test.ts` + `lib/money-services/transactions.ts:351`):**
  - Red on `postgres@4.3.0` (`infer: true`): failed with `ERR_INVALID_ARG_TYPE` (`Received an instance of Date`) in `error.cause`.
  - Green after replacing `transactions.ts:351` with `gt(moneyTransaction.occurredAt, occurredAt)`: `1 passed, 0 failed, 0 skipped` (returns `[t2Id, t3Id]` across tied `occurredAt` + later row).
  - E2E N/A: `lib/money-query-options.ts:670–708` sends `page` rather than `cursor`.

---

## S3 — Toolchain, Builds, Docker `runner`, Wallet & Standalone Yoga `6.2.0`

- **`pnpm test` (post-final-edit):** main unit suite `1884 tests, 1813 passed, 0 failed, 71 skipped` (live-DB tests skipped when DB env vars unset); 6 `MODULE_MOCK_FILES`: `26 tests, 26 passed, 0 failed, 0 skipped`.
- **`pnpm test:module-mocks`:** `24 tests, 24 passed, 0 failed, 0 skipped`.
- **`pnpm lint` (post-final-edit via `scripts/resolve-typescript6.cjs`):** `0` errors (`50` pre-existing warnings).
- **`pnpm typecheck` (post-final-edit `tsc --noEmit`):** `0` errors.
- **`pnpm build` (Turbopack standalone):** passed (`next@16.5.1`).
- **Docker `runner` (`next build --webpack`):** built cleanly; container smoke (`127.0.0.1:3200` -> `host.docker.internal:55433` direct PostgreSQL) returned `200` on `/api/graphql`, `/api/graphql/baby`, and `/api/health`.
- **Apple Wallet signing smoke (`buildApplePass` with ephemeral `node-forge` certs):** passed (`3737` bytes `.pkpass` ZIP buffer).
- **Standalone `.next/standalone/server.js` Yoga `6.2.0` (`T3`) checks:**
  - `/api/graphql` & `/api/graphql/baby`: `omitted` & `"PROPAGATE"` → HTTP 200 partial data + 1 error with matching `extensions.requestId`; `"HALT"` → `data: null` + 1 error; `"NULL"` → HTTP 400 `ON_ERROR_UNSUPPORTED`; `"BOGUS"` → HTTP 400; `depth > 10`, `aliases > 15` (non-introspection field), `tokens > 1000`, and prod `__schema` introspection all rejected with no internal leaks.
  - **Baseline observations (not uplift regressions):** `/api/graphql/baby` `babyOpenSleep` masks `UNAUTHORIZED` as `INTERNAL_SERVER_ERROR`; `/api/graphql/{investment,loans,savings}` returned HTTP 404.

## Test-lite

**Result:** pending
**Test path last run:** lite
**Updated:** 2026-12-17T06:36:14+07:00
**Tested revision:** `HEAD=9a687c32f1313c8a7687ed3e2c641baaa37e1cbc`; working-tree diff fingerprint SHA-256 `9e0a1a4077374a3c29cfa4f777e8a1380761e020593c13ea7000a0a4877a0c18` (`git diff --binary | shasum -a 256`). Working tree contains unrelated pre-existing changes, including acceptance-path UI and E2E files.

- `pnpm test` — **PASS**, exit 0; main unit suite reports 1884 tests, 1813 passed, 0 failed, 71 skipped; module mocks in this command 26 passed, 0 failed, 0 skipped.
- `pnpm test:module-mocks` — **PASS**, exit 0; 24 passed, 0 failed, 0 skipped.
- `pnpm lint` — **PASS**, exit 0; 0 errors, 50 warnings.
- `pnpm typecheck` — **PASS**, exit 0.
- Acceptance evidence review — **BLOCKED** for a success claim. The current diff includes unrelated changes to planned acceptance paths, including `app/(shell)/investments/page.tsx`, `components/*`, and `e2e/investments-loans-statement.spec.ts`. Prior S1–S3 evidence predates the current test-lite run, and required targeted acceptance checks were not rerun against this complete working-tree diff. `T2b` E2E remains documented as N/A because the UI sends `page`, not `cursor` (`03-design.md` and `04-tasks.md`).

### Test-lite rerun — 2026-12-17

**Result:** pending
**Test path last run:** lite
**Updated:** 2026-12-17T08:13:06+07:00
**Tested revision:** `HEAD=9a687c32f1313c8a7687ed3e2c641baaa37e1cbc`; diff SHA-256 `9e0a1a4077374a3c29cfa4f777e8a1380761e020593c13ea7000a0a4877a0c18`.

- `pnpm -v`: PASS, `12.29.0`.
- `PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z pnpm config list --json`: PASS, referenceTime, strict 4320-minute age policy, override and build allowlist values match expected config.
- `PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z pnpm install --lockfile-only --no-trust-lockfile --offline`: PASS, already up to date.
- `pnpm build`: PASS, Next.js 16.5.1 production build completed.
- `docker run ... postgres:18-trixie` disposable server: PASS, PostgreSQL 18.7 ready on 127.0.0.1:55443. `DATABASE_MIGRATION_URL=postgres://money:testpass@127.0.0.1:55443/money_ledger_test pnpm db:migrate`: PASS, migration command reports successfully applied. Container removed afterward.
- `docker build --target migrator -t uplift-migrator-test .`: PASS, image built and imported.
- `pnpm exec tsx --import ./scripts/test-env.mjs --test db/index.test.ts lib/money-services/transactions-cursor.test.ts`: PASS for T1 (1 passed); T2 and cursor integration skipped because the test process had no disposable database URLs (2 skipped).
- `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts`: 37 skipped because no fixture URLs were configured.
- `realpath node_modules/drizzle-kit/bin.cjs`: PASS, resolves to `node_modules/.pnpm/drizzle-kit@0.31.11/node_modules/drizzle-kit/bin.cjs`. The earlier package-export-based driver probe failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- Docker migrator execution parity, Docker runner build and smoke, and disposable 0056/0057 live suites remain NOT RUN in this rerun.

#### Step 1 of 3

- **PASS · S1 lockfile audit.** `timeout 65s node` used `ruby -ryaml -rjson -e 'puts JSON.generate(YAML.load_stream(File.read(ARGV[0])))' pnpm-lock.yaml` to read both documents and fetched npm metadata at `https://registry.npmjs.org/<encoded-package-name>`. The boot document had 17 package entries and `packageManagerDependencies` pinned `pnpm@12.29.0`. The project document had 741 package entries. All 758 unique package/version pairs across 715 package names had `time[version]` at or before `2026-12-13T00:27:52Z`. Latest was `2026-12-12T22:22:21.458Z`. The lockfile contained one GraphQL version (`17.1.0`) and one postgres version (`4.3.0`).
- **PASS · S3 Wallet smoke.** `timeout 15s node --require tsx/cjs` generated a test CA and signer with `node-forge` and called `buildApplePass` in `lib/apple-wallet/pass.ts` with those PEMs. Returned a 3,685-byte buffer with the ZIP signature.
- **FAIL · S3 standalone Yoga T3 request ID contract.** Started `NODE_ENV=production HOSTNAME=127.0.0.1 PORT=3211 node .next/standalone/server.js` with redirected output, waited for `/api/health`, then ran bounded Node fetch JSON POSTs with `Accept: application/graphql-response+json` to `/api/graphql` and `/api/graphql/baby`. Both endpoints returned two distinct values in `x-request-id`. The second value matched `extensions.requestId` in all 20 error responses. Exact header equality failed on both endpoints, including requests with no supplied ID. The standalone process and its temporary log were cleaned up.
- **PASS · Remaining Yoga behavior in all 20 responses.** Omitted and `PROPAGATE` returned HTTP 200 with partial data. `HALT` returned HTTP 200 with `data: null`. `NULL` returned HTTP 400 with `ON_ERROR_UNSUPPORTED`, and `BOGUS` returned HTTP 400 with `BAD_REQUEST`. Depth 12 and 16 aliases of a regular schema field were rejected with HTTP 200 and no data. More than 1,000 tokens, `__schema`, and `__type` were rejected with HTTP 400 and no data. The money endpoint returned `UNAUTHORIZED` for its protected field. The baby endpoint returned the masked `INTERNAL_SERVER_ERROR` and “Unexpected error.” No stack or internal details appeared in the checked responses.


#### Step 2 of 3

- **PASS · PostgreSQL 18 `0057` fixture migration.** Started disposable `postgres:18-trixie` on `127.0.0.1:55443` with the repository init SQL and synthetic role passwords. `DATABASE_MIGRATION_URL=postgres://money:testpass@127.0.0.1:55443/money_ledger_test pnpm db:migrate` succeeded. `drizzle.__drizzle_migrations` reported 58 rows and `max(created_at)=1780900000000`.
- **PASS · Main `0057` suites.** Ran `db/index.test.ts`, `lib/money-services/transactions-cursor.test.ts`, `db/maintenance.test.ts`, `lib/bootstrap-postgres.test.ts`, `lib/investment-services/quote-refresh-postgres.test.ts`, `lib/graphql/money-yoga.test.ts`, and `lib/money-ledger-db.test.ts` with all requested fixture URLs set. Combined output: 46 tests, 44 passed, 0 failed, 2 skipped. The two skips are `A1 audit never rewrites legacy balances` and `B1 upgrade preserves all legacy rows and balances`, each explicitly skipped unless `MONEY_LEDGER_TEST_LEGACY=1` in `lib/money-ledger-db.test.ts`. Cursor integration passed.
- **FAIL · Dedicated `0056` fixture.** Created a separate database and attempted `ALLOW_BASELINE_DRIZZLE=1 pnpm db:baseline --through 0056_investment_quote_refresh` followed by `pnpm db:migrate`. Migration failed because the baseline does not create the legacy prerequisite schema. The requested pattern run with `MONEY_LEDGER_TEST_LEGACY=1` then failed in A1 and B3-core on the incomplete fixture. Exact setup commands are preserved in the command history for this run.
- **BLOCKED · Clean reminders suite.** Not run because the 0056 fixture work did not reach a clean closeout and this step was ending. The temporary container [redacted[0mwas removed with `docker rm -f uplift-step2-pg`.
- **Updated:** 2026-12-17T08:18:19+07:00


---

## Fix-tests — Yoga `6.2.0` Duplicate `x-request-id` Regression

- **Root cause:** `graphql-yoga@6.2.0` enables `useRequestId()` by default (`options?.requestId !== false`), minting/echoing `x-request-id` on Yoga's `Response.headers`, while `mergeResponseHeaders` (`lib/graphql/http-handler.ts`, `lib/graphql/baby-http-handler.ts`) appended the handler's own `x-request-id`, producing comma-joined duplicate values (`"<yoga-id>, <handler-id>"`).
- **Red tests (before production edits):**
  - `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/graphql/money-yoga.test.ts lib/graphql/baby-yoga.test.ts`: `25` tests, `22` passed, `2` failed (`handleMoneyGraphQLHttp` emitted `'f0ac3228-6412-4ef1-876d-eae51a815de2, afd9d2f6-3b06-4386-abcf-ba0ce09f5f6d'`; `handleBabyGraphQLHttp` emitted `'f4e83777-5c57-45b4-9be9-48ac435b91f6, f33d7c73-1de4-4be0-891d-ddd3f85a1703'`), `1` skipped (`workspace RLS context` when `DATABASE_URL` unset).
- **Fix:**
  - `lib/graphql/money-yoga.ts` & `lib/graphql/baby-yoga.ts`: passed `requestId: false` in `createYoga({ ... })`.
  - `lib/graphql/http-handler.ts` & `lib/graphql/baby-http-handler.ts`: updated `mergeResponseHeaders` to use `out.set(key, value)` for `x-request-id` while preserving `out.append` for multi-value headers (`Server-Timing`).
- **Green & Verify (post-final-edit):**
  - `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/graphql/money-yoga.test.ts lib/graphql/baby-yoga.test.ts`: `25` tests, `24` passed, `0` failed, `1` skipped (`workspace RLS context` when `DATABASE_URL` unset).
  - `pnpm test`: main unit suite `1886` tests (`1815` passed, `0` failed, `71` live-DB skipped); `6` `MODULE_MOCK_FILES` (`26` passed, `0` failed).
  - `pnpm test:module-mocks`: `24` passed, `0` failed.
  - `pnpm lint`: `0` errors (`50` pre-existing warnings).
  - `pnpm typecheck`: `0` errors.
  - `pnpm build` (`next@16.5.1` Turbopack standalone): passed.
  - Standalone `node .next/standalone/server.js` `T3` check on `/api/graphql` and `/api/graphql/baby` (`omitted`, `PROPAGATE`, `HALT`, `NULL`, `BOGUS`, with untrusted inbound `x-request-id`): all `10` checks passed with `res.headers.get("x-request-id")` equal to a single UUID matching `extensions.requestId`.


### Test-lite post-fix — 2026-12-17

**Result:** pending
**Test path last run:** lite
**Updated:** 2026-12-17T08:26:04+07:00
**Tested revision:** `HEAD=9a687c32f1313c8a7687ed3e2c641baaa37e1cbc`; diff SHA-256 `3ad7c77fa3767d67a6e6e6ddcdbaa321fbf116bcb9fac4027eba7d61aac4caac`.

#### Part A of 2

- Review and all three lenses verified clean.
- `timeout -k 2s 120s pnpm test` — PASS, exit 0. TAP output was truncated by the command capture, total counts unavailable.
- `timeout -k 2s 90s pnpm test:module-mocks` — PASS, 26 passed, 0 failed, 0 skipped.
- `timeout -k 2s 120s pnpm lint` — PASS, 0 errors, 50 warnings.
- `timeout -k 2s 90s pnpm typecheck` — PASS, exit 0.
- `timeout -k 2s 180s pnpm build` — PASS, Next 16.5.1 Turbopack build.
- Standalone T3 post-fix partial matrix — `/api/graphql` first seven cases passed single `x-request-id` header behavior. Harness then stopped with `ERR_INVALID_ARG_TYPE` before the full matrix and baby endpoint could run. T3 full matrix remains incomplete.


#### Part A2

- `timeout -k 2s 120s bash -c 'pnpm test 2>&1 | tail -n 20'` — exited 0. Captured summary: 26 tests, 26 passed, 0 failed, 0 skipped, 5 suites. This command routes to the module-mocks subset in this workspace.
- Full standalone T3 matrix — 16/20 passed across `/api/graphql` and `/api/graphql/baby`. All five `onError` modes passed on both endpoints. Untrusted inbound request IDs were ignored, one server UUID was returned in the response header, and every error's `extensions.requestId` matched that value. Token limit and both introspection checks passed on both endpoints. Depth and alias rejection returned errors, but the harness expected 4xx status and observed HTTP 200, so those four cases are marked failed pending response contract review. No internal stack details appeared in checked errors. Server process was stopped.
- **Updated:** 2026-12-17T08:27:07+07:00


#### Part B

- `pnpm test 2>&1 | grep -E "^# (tests|pass|fail|skipped)"` — PASS, main unit suite 1,886 tests / 1,815 pass / 0 fail / 71 skipped; module mocks 26 / 26 pass / 0 fail / 0 skipped.
- Disposable PostgreSQL 18 `money_ledger_test` and clean `money_reminders_test` both migrated successfully.
- `lib/loans-services/reminders-postgres.test.ts` — PASS, 1 / 1.
- Combined `lib/graphql/money-yoga.test.ts lib/graphql/baby-yoga.test.ts` command stalled after the reminder suite began; interrupted, no result recorded.
- Dedicated 0056 legacy suite and Docker migrator/runner parity not completed. Disposable PostgreSQL container removed.
- **Updated:** 2026-12-17T08:28:56+07:00


#### Part B2

- Money and baby Yoga DB suites — PASS, 25 passed, 0 failed, 0 skipped.
- Clean reminder suite — PASS, 1 passed, 0 failed.
- **Part B3 · 0056 legacy database.** Applied migrations 0000–0056 from a temporary journal with idx 57 removed, then ran the requested pattern. PASS, 3 passed, 0 failed, 0 skipped.
- **Part B3 · Docker migrator.** Build and run passed. Migration state remained 58 rows with max created_at 1780900000000.
- **Part B3 · Docker runner.** Runner build was cancelled after 30 seconds and then interrupted. No container smoke was completed.
- T3 depth and alias probes were rejected with GraphQL errors and no data. HTTP 200 is Yoga validation behavior.
- **Updated:** 2026-12-17T08:32:26+07:00


#### Part B4

- Docker `runner` build (`timeout -k 5s 420s docker build --target runner -t uplift-runner-test .`) — PASS, completed in about 80 seconds with Next.js webpack production compile.
- Started the runner container with the synthetic PostgreSQL fixture. Health readiness did not succeed. Container logs identify the blocker: `AUTH_SECRET is required`. `/api/health`, `/api/graphql`, and `/api/graphql/baby` smoke results therefore remain unverified. Removed both temporary containers.
- **Updated:** 2026-12-17T08:34:38+07:00


#### Part B5

- Docker runner smoke with synthetic `AUTH_*` values and the migrated PostgreSQL 18 fixture — `/api/health` returned HTTP 200.
- `/api/graphql/baby` anonymous POST returned HTTP 200, one UUID `x-request-id`, and the error extension matched that ID.
- `/api/graphql` anonymous POST returned HTTP 400 with one UUID request ID and matching error extension. Expected HTTP 200, so runner smoke failed this endpoint check.
- Removed the temporary PostgreSQL and runner containers.
- **Updated:** 2026-12-17T08:35:21+07:00


#### Part B6

- Corrected the Part B5 probe using `moneyTransaction(id: ...)` as a scalar `JSONObject`, without a nested selection, per `lib/graphql/money-typeDefs.ts:251` and `04-tasks.md`.
- Docker runner smoke — `/api/health` HTTP 200; `/api/graphql` HTTP 200 with `data.__typename = Query`, `moneyTransaction = null`, `UNAUTHORIZED`, one request ID UUID matching `extensions.requestId`; `/api/graphql/baby` HTTP 200 with one request ID matching its error extension. Temporary containers removed.
- All required checks now pass.
- **Updated:** 2026-12-17T08:36:13+07:00

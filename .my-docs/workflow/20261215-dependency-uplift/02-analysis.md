# Analysis

**Result:** done

## Context

- **Goal:** Uplift project dependencies to the newest stable versions published at least 72 hours ago.
- **Registry check timestamp (UTC):** `2026-12-16T00:27:52Z`
- **72-hour UTC cutoff (`now - 72h`):** `2026-12-13T00:27:52Z` (only versions with npm `time[version] <= 2026-12-13T00:27:52Z` are eligible).
- **Manifest scope:** Root [`package.json`](file:///Users/ptquang86/ws/my-apps/package.json) (single package; no workspace sub-packages), new [`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml) (required by `pnpm` 12), [`pnpm-lock.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-lock.yaml), [`.npmrc`](file:///Users/ptquang86/ws/my-apps/.npmrc) (obsolete non-auth keys removed), [`.nvmrc`](file:///Users/ptquang86/ws/my-apps/.nvmrc) (`24.18.1`), and [`Dockerfile`](file:///Users/ptquang86/ws/my-apps/Dockerfile) (`node:22.22-bookworm-slim`, `pnpm@12.29.0`).
- **Pre-existing dirty tree:** Uncommitted changes exist in `app/(shell)/investments/page.tsx`, `components/*`, `lib/*`, `docker-compose-db.yml`, `e2e/*`, and `.my-docs/workflow/*`; all must be preserved untouched.

## Candidate inventory (verified against npm registry)

### 1. Eligible direct updates (`published <= 2026-12-13T00:27:52Z`)

| Section | Package | Current spec (installed) | Eligible target | Target published (UTC) | Bump | Notes & primary source |
|---------|---------|--------------------------|-----------------|------------------------|------|------------------------|
| `dependencies` | `@escape.tech/graphql-armor-max-aliases` | `^2.6.2` (`2.6.2`) | `^2.6.3` | `2026-11-30T10:28:26.820Z` | patch | `engines.node >=18`; [npm](https://www.npmjs.com/package/@escape.tech/graphql-armor-max-aliases/v/2.6.3) |
| `dependencies` | `@escape.tech/graphql-armor-max-depth` | `^2.4.2` (`2.4.2`) | `^2.4.3` | `2026-11-30T10:28:26.855Z` | patch | `engines.node >=18`; [npm](https://www.npmjs.com/package/@escape.tech/graphql-armor-max-depth/v/2.4.3) |
| `dependencies` | `@escape.tech/graphql-armor-max-tokens` | `^2.5.1` (`2.5.1`) | `^2.5.2` | `2026-11-30T10:28:27.025Z` | patch | `engines.node >=18`; [npm](https://www.npmjs.com/package/@escape.tech/graphql-armor-max-tokens/v/2.5.2) |
| `dependencies` | `@graphql-tools/schema` | `^11` (`11.0.6`) | `^11.0.10` | `2026-11-25T14:02:42.761Z` | patch | `engines.node >=22.18.0`; `graphql: ^16 \|\| ^17`; [releases](https://github.com/ardatan/graphql-tools/releases) |
| `dependencies` | `@graphql-yoga/plugin-response-cache` | `^4.1.1` (`4.1.1`) | `^4.2.0` | `2026-12-08T19:18:43.100Z` | minor | Requires `graphql-yoga: ^6.2.0`, `node >=22.15.0`; [release](https://github.com/graphql-hive/graphql-yoga/releases/tag/%40graphql-yoga%2Fplugin-response-cache%404.2.0) |
| `dependencies` | `@tanstack/react-query` | `^5.108.4` (`5.108.4`) | `^5.108.7` | `2026-12-08T08:32:09.611Z` | patch | Peer `react: ^18 \|\| ^19`; [releases](https://github.com/TanStack/query/releases) |
| `dependencies` | `graphql-yoga` | `^6.1.1` (`6.1.1`) | `^6.2.0` | `2026-12-08T19:15:30.922Z` | minor | Adds `onError` param (`PROPAGATE` default; `HALT` now accepted vs HTTP 400 `BAD_REQUEST` in `6.1.1`; `NULL` returns HTTP 400 `ON_ERROR_UNSUPPORTED`); Money consumes partial data (`lib/money-query-options.ts:395`, `lib/gql-request-with-circuit.ts:51–74`); [release](https://github.com/graphql-hive/graphql-yoga/releases/tag/graphql-yoga%406.2.0) |
| `dependencies` | `next` | `16.4.6` (`16.4.6`) | `16.5.1` | `2026-12-07T13:04:29.195Z` | minor | `16.5.2` excluded (`<72h`); keeps webpack, `proxy.ts`, `standalone`, TS7/ESLint 10; [v16.5.0](https://github.com/vercel/next.js/releases/tag/v16.5.0) · [v16.5.1](https://github.com/vercel/next.js/releases/tag/v16.5.1) |
| `dependencies` | `passkit-generator` | `^3.7.0` (`3.7.0`) | `^3.7.1` | `2026-12-08T13:59:05.238Z` | patch | Fixes `pass.strings` quote escaping (`#279`); depends on `joi: 17.13.4`; [v3.7.1](https://github.com/alexandercerutti/passkit-generator/releases/tag/v3.7.1) |
| `dependencies` | `postgres` | `^3.4.9` (`3.4.9`) | `^4.3.0` | `2026-12-08T21:53:18.068Z` | **MAJOR** | Settled (`D1` / `D1.1a`): add `infer: true` in `db/index.ts`; `options.parsers`/`serializers` `Proxy` forwards `drizzle-orm@0.45.4` `transparentParser` overrides (`infer: true` selects OIDs, does not stringify raw `Date`/objects); `drizzle-kit@0.31.11` lists `postgres: ^3.4.4` in `devDependencies` only and resolves root `postgres` at runtime; [v4.0.0](https://github.com/porsager/postgres/releases/tag/v4.0.0) · [v4.3.0](https://github.com/porsager/postgres/releases/tag/v4.3.0) |
| `devDependencies` | `@next/bundle-analyzer` | `^16.4.6` (`16.4.6`) | `^16.5.1` | `2026-12-07T12:52:27.464Z` | minor | Aligned with `next@16.5.1`; `16.5.2` excluded (`<72h`) |
| `devDependencies` | `@playwright/test` | `^1.64.1` (`1.64.1`) | `^1.66.0` | `2026-12-10T19:55:20.615Z` | minor | Adds failure-only reporter & retry rules; may require `playwright install chromium` locally; [v1.66.0](https://github.com/microsoft/playwright/releases/tag/v1.66.0) |
| `devDependencies` | `@types/node` | `^26.6.5` (`26.6.5`) | `^26.6.12` | `2026-12-10T11:38:42.682Z` | patch | Type defs only |
| `devDependencies` | `@types/react` | `19.3.0` (`19.3.0`) | `19.3.3` | `2026-11-25T14:37:51.670Z` | patch | `19.3.4` excluded (`<72h`); satisfies `@types/react-dom` peer `^19.3.0` |
| `devDependencies` | `eslint` | `10.13.0` (`10.13.0`) | `10.17.0` | `2026-12-11T19:40:36.107Z` | minor | Satisfies `@eslint/compat` & `eslint-config-next` (`>=9.0.0`); [releases](https://github.com/eslint/eslint/releases) |
| `devDependencies` | `eslint-config-next` | `16.4.6` (`16.4.6`) | `16.5.1` | `2026-12-07T12:54:05.265Z` | minor | `16.5.2` excluded (`<72h`); peer `typescript >=4.8.4 <6.1.0` still satisfied by `scripts/resolve-typescript6.cjs` shim |
| `devDependencies` | `tsx` | `^4.23.15` (`4.23.15`) | `^4.23.16` | `2026-12-12T22:22:21.458Z` | patch | Published ~74h ago; depends on `esbuild: ~0.28.0` |
| `optionalDependencies` | `@next/swc-darwin-arm64` | `16.4.6` (`16.4.6`) | `16.5.1` | `2026-12-07T12:53:42.364Z` | minor | Aligned with `next@16.5.1`; `16.5.2` excluded (`<72h`) |
| `packageManager` | `pnpm` | `pnpm@10.5.2` | `pnpm@12.29.0` | `2026-12-10T00:47:55.497Z` | **MAJOR** | Settled (`D2` / `D2.1`): update `package.json` `packageManager`, `engines.pnpm: ">=12"`, `Dockerfile` `corepack prepare pnpm@12.29.0 --activate`, and migrate settings to `pnpm-workspace.yaml` |

### 2. Excluded `< 72h` releases & held overrides/toolchains

- **Excluded due to `< 72h` age (`published > 2026-12-13T00:27:52Z`):**
  - `next` `16.5.2` (`2026-12-15T18:55:01.941Z`)
  - `eslint-config-next` `16.5.2` (`2026-12-15T18:44:00.623Z`)
  - `@next/bundle-analyzer` `16.5.2` (`2026-12-15T18:42:54.460Z`)
  - `@next/swc-darwin-arm64` `16.5.2` (`2026-12-15T18:45:08.332Z`)
  - `@types/react` `19.3.4` (`2026-12-14T16:42:26.724Z`)
  - `node-forge` `1.4.5` (`2026-12-14T04:02:06.472Z`) — held at `^1.4.4` and guarded by `minimumReleaseAge: 4320`.
- **Already at latest stable (or held on active track):**
  - `next-auth` (`^5.0.0-beta.32`): `beta` tag is `5.0.0-beta.32` (`2026-07-20T22:57:40.465Z`); `latest` tag is v4 (`4.24.15`) — must not downgrade to v4.
  - `drizzle-orm` (`^0.45.4`) and `drizzle-kit` (`^0.31.11`): latest stable; `1.0.0-rc.6` / `1.0.0-beta.22` are pre-releases.
  - `typescript` (`^7.0.2`): latest stable (`7.1.0-beta` is beta).
  - Unchanged latest stable packages: `@auth/core` (`0.41.3`), `@visx/*` (`4.0.0`), `csv-parse` (`7.0.3`), `graphql` (`17.1.0`), `graphql-request` (`7.4.0`), `graphql-scalars` (`2.0.1`), `qrcode` (`1.5.4`), `react` / `react-dom` (`19.3.1`), `web-push` (`4.0.0`), `yahoo-finance2` (`4.0.6`), `zod` (`4.6.7`), `@eslint/compat` (`2.1.1`), `@tailwindcss/postcss` (`4.3.5`), `tailwindcss` (`4.3.5`), `@types/node-forge` (`1.3.14`), `@types/qrcode` (`1.5.6`), `@types/react-dom` (`19.3.0`), `@types/web-push` (`3.6.4`), `@typescript/typescript6` (`6.0.2`), `dotenv` (`18.0.10`).
- **`pnpm-workspace.yaml` settings (migrated from `package.json` `"pnpm"` & `.npmrc` for `pnpm@12.29.0`):**
  - `overrides`: `esbuild: "0.28.2"` (`2026-08-08T20:00:55.454Z`), `joi: "17.13.9"` (`2026-10-28T10:04:26.342Z`), `graphql: "^17.1.0"`, `node-forge: "^1.4.4"`.
  - `allowBuilds`: `esbuild: true`, `fsevents: true`, `sharp: true`, `"unrs-resolver": true` (replaces `onlyBuiltDependencies`).
  - `autoInstallPeers: true`, `strictPeerDependencies: false`, `minimumReleaseAge: 4320` (72h = 4320 minutes).

## Existing reuse candidates

- [`scripts/resolve-typescript6.cjs`](file:///Users/ptquang86/ws/my-apps/scripts/resolve-typescript6.cjs): Existing ESLint ↔ TS6/TS7 compatibility shim for `eslint-config-next`.
- [`scripts/run-unit-tests.mjs`](file:///Users/ptquang86/ws/my-apps/scripts/run-unit-tests.mjs): Existing unit + `--experimental-test-module-mocks` test runner.
- [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts): Shared `createClient` helper where `infer: true` covers both web (`__money_pg_client`) and maintenance (`__money_maintenance_db_instance`) pools.
- [`db/maintenance.test.ts`](file:///Users/ptquang86/ws/my-apps/db/maintenance.test.ts) & [`lib/graphql/money-yoga.test.ts`](file:///Users/ptquang86/ws/my-apps/lib/graphql/money-yoga.test.ts): Existing test patterns for DB options/RLS and GraphQL Yoga.

## Reach (blast radius)

- **Manifests & Docker:** [`package.json`](file:///Users/ptquang86/ws/my-apps/package.json), [`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml), [`.npmrc`](file:///Users/ptquang86/ws/my-apps/.npmrc), [`pnpm-lock.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-lock.yaml), [`Dockerfile`](file:///Users/ptquang86/ws/my-apps/Dockerfile).
- **API runtime:** GraphQL Yoga servers in [`lib/graphql/baby-yoga.ts`](file:///Users/ptquang86/ws/my-apps/lib/graphql/baby-yoga.ts) and [`lib/graphql/money-yoga.ts`](file:///Users/ptquang86/ws/my-apps/lib/graphql/money-yoga.ts) (plus partial-data client [`lib/gql-request-with-circuit.ts`](file:///Users/ptquang86/ws/my-apps/lib/gql-request-with-circuit.ts)), Next.js `16.5.1` (`next.config.ts`, `proxy.ts`, webpack build, `standalone` output). Baseline observations (predating uplift): `babyProfile`/`babyOpenSleep` call `requireBabyWorkspace` before `try/catch` (`lib/graphql/baby-context.ts:173–183`, `baby-resolvers.ts:175–182,211–225`), so Yoga masks `UNAUTHORIZED` as `INTERNAL_SERVER_ERROR` in production; direct Money Yoga probes for `/api/graphql/{investment,loans,savings}` returned 404 on `6.1.1` (`graphqlEndpoint: "/api/graphql"`).
- **DB runtime, migrations & callers:** [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts) (`drizzle-orm@0.45.4` + `postgres@4.3.0`), [`lib/money-services/transactions.ts`](file:///Users/ptquang86/ws/my-apps/lib/money-services/transactions.ts#L334-L374) (pre-existing raw `Date` interpolation on ascending cursor path at `:351`), [`scripts/run-drizzle-migrate.mjs`](file:///Users/ptquang86/ws/my-apps/scripts/run-drizzle-migrate.mjs) & [`Dockerfile`](file:///Users/ptquang86/ws/my-apps/Dockerfile) `migrator` (`drizzle-kit@0.31.11`), `scripts/baseline-drizzle-migrations.mjs`, `scripts/backfill-finance-unify.mjs`, `scripts/reset-local-db-schema.mjs`, [`scripts/recompute-money-balances.mjs`](file:///Users/ptquang86/ws/my-apps/scripts/recompute-money-balances.mjs), DB tests (`lib/money-ledger-db.test.ts`, `lib/bootstrap-postgres.test.ts`, `lib/investment-services/quote-refresh-postgres.test.ts`, `lib/loans-services/reminders-postgres.test.ts`, `db/maintenance.test.ts`), and `e2e/money-ledger.spec.ts`.
- **Tooling / tests:** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:module-mocks`, `pnpm build`, and `pnpm test:e2e`.

## User & data breakage

- **Data / serialization:** `drizzle-orm@0.45.4/postgres-js/driver.js:15–22` installs `transparentParser` (`(val) => val`) for `1184`, `1082`, `1083`, `1114`, `1182`, `1185`, `1115`, `1231` parsers/serializers and `114`/`3802` serializers. Setting `infer: true` in `db/index.ts:createClient` restores client-side parameter OID inference (`src/types.js:335–346`), but does **not** stringify raw `Date` or plain objects; `src/connection.js:523–539` checks serializer output (`Buffer.byteLength`). Only Drizzle mapped columns (`pg-core/columns/timestamp.js:30–36`, `jsonb.js:17–27`) convert `Date` ↔ ISO string and object ↔ JSON; raw `db.execute` returns driver rows directly (`postgres-js/session.js:30–53`).
- **`drizzle-kit@0.31.11` driver resolution:** `node_modules/drizzle-kit/package.json:45–51,104` lists `postgres: ^3.4.4` in `devDependencies` only (no driver dependency in `pnpm-lock.yaml:5039–5048`). `bin.cjs:78876,78945–78965` checks `pg` first, then resolves `postgres` from the project/Node resolution graph and constructs its own `max: 1` client (`infer: false` default on v4) without calling `db/index.ts`. Expect `drizzle-kit` to resolve root `postgres@4.3.0` after uplift unless resolution changes; both `pnpm db:migrate` (`scripts/run-drizzle-migrate.mjs`) and the `Dockerfile` `migrator` target must be verified on a disposable DB through `0057_money_ledger_integrity`.
- **Pre-existing ascending cursor bug (`lib/money-services/transactions.ts:351`):** The ascending keyset path interpolates a raw `Date` (`sql\`${moneyTransaction.occurredAt} > ${occurredAt}\``) instead of `gt(moneyTransaction.occurredAt, occurredAt)`. Both installed `postgres@3.4.9` (`src/connection.js:958–964`, `src/bytes.js:21–24`) and target `postgres@4.3.0` fail `Buffer.byteLength` on unmapped `Date` objects (`ERR_INVALID_ARG_TYPE`), so this predates the uplift. Must be reproduced on both drivers (including tied timestamps) with failing tests added before any fix (`AGENTS.md`).
- **Toolchain / Docker:** `pnpm@12.29.0` ignores `package.json` `"pnpm"` and non-auth `.npmrc` settings; moving them into `pnpm-workspace.yaml` and copying `pnpm-workspace.yaml` in `Dockerfile` prevents silent loss of `overrides`, `allowBuilds`, and peer settings.
- **Playwright:** Upgrading `@playwright/test` to `1.66.0` may require `pnpm exec playwright install chromium` locally before running `test:e2e`.

## Risks

- **`postgres@4.3.0` + `drizzle-orm@0.45.4` & `drizzle-kit@0.31.11` live verification:** Live DB test suites require explicit env vars beyond `DATABASE_URL` (`DATABASE_MAINTENANCE_URL`, `DATABASE_MIGRATION_URL`, `TEST_RECURRENCE_DATABASE_URL`, `TEST_MAINTENANCE_DATABASE_URL`, `MONEY_LEDGER_TEST_ADMIN_URL`, `MONEY_LEDGER_TEST_APP_URL`, `BOOTSTRAP_TEST_ADMIN_URL`, `QUOTE_TEST_ADMIN_URL`, `LOAN_REMINDER_TEST_DATABASE_URL`), or they skip silently (`db/maintenance.test.ts:31–37`, `lib/money-ledger-db.test.ts:10–24,36`). Compatibility for `D1` requires a recorded non-skipped live run and Docker migrator journal check.
- **GraphQL Yoga `6.2.0` request/error contract:** Existing unit tests omit `onError` or bypass HTTP parsing (`baby-yoga.test.ts:6–9`); standalone HTTP checks across omitted, `PROPAGATE`, `HALT`, `NULL`, invalid `onError`, limits, production introspection, request IDs, and error masking are required after uplift.
- **`pnpm@12.29.0` lockfile & transitive `minimumReleaseAge: 4320`:** Lockfile regeneration and strict `pnpm-workspace.yaml` validation must pass `pnpm install` + `pnpm install --frozen-lockfile`.
- **Next.js `16.5.1` + ESLint `10.17.0` + `@graphql-tools/schema` `11.0.10`:** Verified by `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, and standalone server checks (including single `graphql@17.1.0` lockfile/bundle check).

## Open questions

None — `D1` and `D2` settled in [`02b-grill.md`](file:///Users/ptquang86/ws/my-apps/.my-docs/workflow/20261215-dependency-uplift/02b-grill.md) (`Result: frontier-empty`).

## Proposed Has (for parent card update)

- `Has UI`: `no`
- `Has API`: `yes`
- `Has DB`: `yes`
- `Has auth/PII/schema`: `no`

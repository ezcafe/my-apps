# Design

**Result:** done

## Necessity & reuse check

Applying the necessity and reuse ladder before changing any code or config:

1. **Need to exist:** Yes — the user asked to uplift all eligible dependencies (`>= 72h` old) and settled `D1` (`postgres@^4.3.0` with stable `drizzle-orm@^0.45.4`) and `D2` (`pnpm@12.29.0` in `package.json` and `Dockerfile`).
2. **Codebase reuse:** Reuse the existing root manifest ([`package.json`](file:///Users/ptquang86/ws/my-apps/package.json)), lockfile ([`pnpm-lock.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-lock.yaml)), Docker build & migrator ([`Dockerfile`](file:///Users/ptquang86/ws/my-apps/Dockerfile)), migration wrapper ([`scripts/run-drizzle-migrate.mjs`](file:///Users/ptquang86/ws/my-apps/scripts/run-drizzle-migrate.mjs)), shared DB pool helper ([`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts)), ESLint TS6 shim ([`scripts/resolve-typescript6.cjs`](file:///Users/ptquang86/ws/my-apps/scripts/resolve-typescript6.cjs)), and unit test runner ([`scripts/run-unit-tests.mjs`](file:///Users/ptquang86/ws/my-apps/scripts/run-unit-tests.mjs)).
3. **Platform / package-manager features:** Use `pnpm` 12's native `pnpm-workspace.yaml` settings (`minimumReleaseAge: 4320`, `minimumReleaseAgeStrict: true`, `minimumReleaseAgeIgnoreMissingTime: false`, `overrides`, `allowBuilds`, `autoInstallPeers`, `strictPeerDependencies`) paired with run-scoped `PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z` instead of custom resolution wrappers or hardcoded past timestamps that block future upgrades, and use `postgres@4.3.0`'s built-in `infer: true` option instead of rewriting Drizzle queries globally.
4. **Minimum new code:** One configuration file ([`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml), replacing deprecated `.npmrc` keys and `package.json`'s `"pnpm"` block), one option line (`infer: true`) in [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts), focused DB verification tests (`db/index.test.ts`), and — only if baseline/target reproduction confirms the pre-existing ascending cursor bug — a failing repro test plus replacing `sql\`... > ${occurredAt}\`` with `gt(...)` at [`lib/money-services/transactions.ts`](file:///Users/ptquang86/ws/my-apps/lib/money-services/transactions.ts#L351).

---

## Option A (Reuse / Smallest Complete Change)

### How it works

Uplift all eligible packages (`published <= 2026-12-13T00:27:52Z`) directly in [`package.json`](file:///Users/ptquang86/ws/my-apps/package.json), keep `drizzle-orm@^0.45.4` and `drizzle-kit@^0.31.11` on their stable tracks, add `infer: true` to `createClient` in [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts) so `postgres@^4.3.0` retains v3 OID inference, migrate `pnpm` settings from `package.json` + `.npmrc` into [`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml) for `pnpm@12.29.0`, and verify the changed GraphQL Yoga `6.2.0` `onError` contract and full DB/migration runtime against disposable live databases.

1. **Why `infer: true` works — and its exact serialization boundary (`D1.1a`):**
   - Verified in [`postgres@4.3.0/src/index.js#L727-L731`](https://github.com/porsager/postgres/blob/v4.3.0/src/index.js#L727-L731), `options.parsers` and `options.serializers` are `Proxy` views over `types.parsers` and `types.serializers`. `drizzle-orm@0.45.4` ([`postgres-js/driver.js:15–22`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/postgres-js/driver.js#L15-L22)) installs `transparentParser` (`(val) => val`) on `1184`, `1082`, `1083`, `1114`, `1182`, `1185`, `1115`, `1231` (parsers & serializers) and `114`, `3802` (serializers) cleanly without throwing.
   - **No blanket round-trip behavior:** `infer: true` ([`src/types.js#L335-L346`](https://github.com/porsager/postgres/blob/v4.3.0/src/types.js#L335-L346)) selects parameter OIDs (`Date` → `1184`, `boolean` → `16`, `bigint` → `20`, `Uint8Array` → `17`); it does **not** encode raw `Date` or plain objects into strings. [`src/connection.js#L523-L539`](https://github.com/porsager/postgres/blob/v4.3.0/src/connection.js#L523-L539) checks serializer output (including server-described params) and throws `ERR_INVALID_ARG_TYPE` in `Buffer.byteLength` if an unserialized `Date` or object reaches wire binding. Strings and plain objects still get OID `0` and can trigger `Describe` ([`src/connection.js#L430-L442`](https://github.com/porsager/postgres/blob/v4.3.0/src/connection.js#L430-L442)).
   - **Raw `db.execute` vs. mapped Drizzle columns:** Raw `db.execute` returns driver rows directly (`node_modules/drizzle-orm/postgres-js/session.js:30–53`), so `timestamptz`/`date` come back as **text** and inputs must be ISO strings / `JSON.stringify` / explicit SQL casts. Only mapped Drizzle schema columns ([`timestamp.js:30–36`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/pg-core/columns/timestamp.js#L30-L36), [`jsonb.js:17–27`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/pg-core/columns/jsonb.js#L17-L27)) convert `Date` ↔ ISO string and plain objects ↔ JSON string.

2. **How `drizzle-kit@0.31.11` actually resolves `postgres` (no isolated-v3 guarantee):**
   - [`node_modules/drizzle-kit/package.json:45–51,104`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-kit/package.json#L45-L104) puts `"postgres": "^3.4.4"` in **`devDependencies`** only; `pnpm-lock.yaml:5039–5048` has no driver dependency for `drizzle-kit`.
   - At runtime, `node_modules/drizzle-kit/bin.cjs:78876,78945–78965` checks `pg` first, then resolves `postgres` from the project/Node resolution graph (constructing its own `max: 1` client with default `infer: false` on v4, never calling `db/index.ts`), and executes migrations via [`drizzle-orm/pg-core/dialect.js:44–72`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/pg-core/dialect.js#L44-L72).
   - Therefore, expect `drizzle-kit` to resolve root `postgres@4.3.0` (`infer: false`) after uplift unless resolution changes. After frozen install, record the actual driver selection (`pg` vs `postgres`) and resolved version from project root, `realpath(node_modules/drizzle-kit/bin.cjs)`, and the built Docker `migrator` stage (`Dockerfile:23–29`). Because `drizzle.config.ts:1` imports `"dotenv/config"`, explicitly pass `DATABASE_MIGRATION_URL` pointing to a fresh disposable PostgreSQL 18 fixture DB for both `pnpm db:migrate` (`scripts/run-drizzle-migrate.mjs:11–23`) and Docker `migrator` (`node ./node_modules/drizzle-kit/bin.cjs migrate`) so neither falls back to `.env`, and record which DB connection path (direct PostgreSQL vs PgBouncer, per `docker-compose.yml:48–94`) each disposable check exercises. Expect `58` rows in `drizzle.__drizzle_migrations`, last `created_at = 1780900000000`, and SHA-256 `dc0bc5eb2fdaa57263458e43ead26750dab7549ce284e81b727fe2e2fb98dc67` for `0057_money_ledger_integrity.sql`, and verify the count and ordered `(hash, created_at)` pairs remain unchanged after the Docker `migrator` rerun (`db/migrations/meta/_journal.json:397–410`, [`node_modules/drizzle-orm/migrator.js:11–25`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/migrator.js#L11-L25), [`pg-core/dialect.js:44–72`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/pg-core/dialect.js#L44-L72)). Keep destructive/historical scripts (`scripts/{baseline-drizzle-migrations,backfill-finance-unify,reset-local-db-schema,recompute-money-balances}.mjs`) out of migration smoke tests.

3. **Pre-existing ascending cursor check (`lib/money-services/transactions.ts:334–355,364–374`):**
   - Line 351 (`q.sort === "occurredAt"`, `q.dir === "asc"`, `q.cursor` set) interpolates a raw `Date` (`sql\`${moneyTransaction.occurredAt} > ${occurredAt}\``), while descending (`line 341`) uses `lt(moneyTransaction.occurredAt, occurredAt)` and tie-breakers (`lines 343,353`) use `eq(moneyTransaction.occurredAt, occurredAt)`.
   - Installed `postgres@3.4.9` (`node_modules/postgres/src/connection.js:958–964`, `src/bytes.js:21–24`) and target `postgres@4.3.0` both fail `Buffer.byteLength` on unserialized `Date` values, so any failure here is a **pre-existing baseline bug**, not a v4 upgrade regression.
   - Follow `AGENTS.md` strictly: capture and record the actual page-2 result on `3.4.9` **before `S1` replaces dependencies**, then reproduce on `4.3.0` with `infer: true`, inspecting `error.cause` because Drizzle wraps failures in `DrizzleQueryError` ([`node_modules/drizzle-orm/pg-core/session.js:36–42`](file:///Users/ptquang86/ws/my-apps/node_modules/drizzle-orm/pg-core/session.js#L36-L42)). Assert exact ordered IDs across a tied `occurredAt` timestamp and a later row on page 2. GraphQL forwards `args.query` (`lib/graphql/money-resolvers.ts:840–850`), while the inspected UI builder uses `page` rather than `cursor` (`lib/money-query-options.ts:670–708`), so limit `T2b` to the confirmed failing path with a retained repro test and add E2E only if a UI path actually sends `cursor` (otherwise document why E2E is N/A). Keep a failing test **before** modifying production code (no Git commit before Gate C), and only if confirmed replace line 351 with `gt(moneyTransaction.occurredAt, occurredAt)` (`gt` is already imported on line 2).

4. **GraphQL Yoga `6.2.0` request/error contract & baseline separation:**
   - Yoga `6.2.0` adds GraphQL-over-HTTP `onError` (`PROPAGATE` default; `"HALT"` now accepted instead of `6.1.1`'s HTTP 400 `BAD_REQUEST`; `"NULL"` returns HTTP 400 `ON_ERROR_UNSUPPORTED` instead of `BAD_REQUEST`). Money consumes partial results in [`lib/money-query-options.ts:395`](file:///Users/ptquang86/ws/my-apps/lib/money-query-options.ts#L395) via [`lib/gql-request-with-circuit.ts:51–74`](file:///Users/ptquang86/ws/my-apps/lib/gql-request-with-circuit.ts#L51-L74) (omitting `onError`).
   - Verify repeatable anonymous JSON POST checks against the built standalone server on **both** canonical paths (`/api/graphql` and `/api/graphql/baby`) covering omitted, `PROPAGATE`, `HALT`, `NULL`, invalid `onError`, `x-request-id` in `extensions.requestId`, masked production error non-disclosure, depth/token/alias limits, and production introspection rejection. Also verify single `graphql@17.1.0` in `pnpm-lock.yaml`, execute both schemas in the standalone bundle (`@graphql-tools/schema@11.0.10`), and keep `@graphql-yoga/plugin-response-cache` (`4.2.0`) disabled.
   - **Separate baseline observations (not uplift regressions):**
     - Baby `babyProfile` / `babyOpenSleep` call `requireBabyWorkspace(ctx)` outside `try/catch` ([`lib/graphql/baby-context.ts:173–183`](file:///Users/ptquang86/ws/my-apps/lib/graphql/baby-context.ts#L173-L183), [`baby-resolvers.ts:175–182,211–225`](file:///Users/ptquang86/ws/my-apps/lib/graphql/baby-resolvers.ts#L175-L182)), so production Yoga masks `UNAUTHORIZED` as `INTERNAL_SERVER_ERROR` (unlike `docs/BABY_API.md#10-errors` and unlike Money).
     - Direct Money Yoga probes for documented aliases `/api/graphql/{investment,loans,savings}` (`docs/API.md#graphql`) returned 404 on `6.1.1` (`money-yoga.ts:96` binds `graphqlEndpoint: "/api/graphql"`). Record standalone HTTP observation separately without rewriting routes.

5. **`pnpm@12.29.0` config migration & fixed `D6` UTC cutoff (`D2`, `D2.1`, `D5`, `D6`):**
   - Verified against [pnpm.io/configuring](https://pnpm.io/configuring), [pnpm.io/settings/dependency-resolution](https://pnpm.io/settings/dependency-resolution), [pnpm.io/cli/install](https://pnpm.io/cli/install), [pnpm.io/cli/config](https://pnpm.io/cli/config), [pnpm.io/lockfile](https://pnpm.io/lockfile), and [`pnpm` v12.23.0](https://github.com/pnpm/pnpm/releases/tag/v12.23.0): `pnpm` 11/12 ignores `package.json` `"pnpm"`, replaces `onlyBuiltDependencies` with `allowBuilds`, and restricts `.npmrc` to auth/registry keys. Moving `overrides`, `allowBuilds`, `autoInstallPeers: true`, `strictPeerDependencies: false`, `minimumReleaseAge: 4320`, `minimumReleaseAgeStrict: true` (also enabled by default whenever `minimumReleaseAge` is explicitly set), and `minimumReleaseAgeIgnoreMissingTime: false` (preventing pnpm v11/v12's default `true` from skipping packages missing registry `time` metadata) into `pnpm-workspace.yaml` preserves all repo rules and enforces strict 72h validation without exclusions (`minimumReleaseAgeExclude` left unset/empty) and with lockfile verification active (`trustLockfile` left at default `false`, reinforced via `--no-trust-lockfile`).
   - **Why `referenceTime` is scoped to this run's environment and NOT committed to `pnpm-workspace.yaml`:** By default, `pnpm` counts `minimumReleaseAge` back from the current wall clock, which would let a later install or retry accept `node-forge@1.4.5` (`2026-12-14T04:02:06.472Z`, matching `^1.4.4`) or other post-cutoff releases. Conversely, writing `referenceTime: "2026-12-16T00:27:52Z"` into `pnpm-workspace.yaml` would permanently freeze the cutoff at `2026-12-13T00:27:52Z` and block future dependency upgrades. Scoping `export PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z` to the `S1` shell session (including any retries) pins both resolution (`pnpm install --lockfile-only --no-trust-lockfile`) and frozen verification (`pnpm install --frozen-lockfile --no-trust-lockfile`) to the exact `2026-12-13T00:27:52Z` cutoff for this run while keeping future upgrades free to advance with wall-clock time. Note that `pnpm` ignores `PNPM_CONFIG_REFERENCE_TIME` with a warning only if a clock is more than 10 minutes behind it, so `S1` checks effective settings first with `pnpm config list --json`.
   - **Full lockfile audit & Docker frozen consumption:** Before accepting `pnpm-lock.yaml`, parse every YAML document in the two-document lockfile ([pnpm.io/lockfile](https://pnpm.io/lockfile)) — both the **boot document** (`packageManagerDependencies`, e.g. `pnpm@12.29.0`) and the **project document** (`packages`, covering direct, transitive, optional, and platform-specific packages) — and verify each version's npm `time[version] <= 2026-12-13T00:27:52Z` (querying npm if any date is missing locally and rejecting any unknown or post-cutoff timestamp). `Dockerfile` (`deps` stage) then consumes that exact verified `pnpm-lock.yaml` with `pnpm install --frozen-lockfile` without baking a frozen `referenceTime` into the image.
   - **Peer warnings & minor out-of-scope doc note:** `eslint-config-next@16.5.1` (`typescript >=4.8.4 <6.1.0`) and `graphql-request@7.4.0` (`graphql ^14–^16`) remain intentional peer mismatches (`strictPeerDependencies: false`) because `scripts/resolve-typescript6.cjs` redirects CommonJS resolution at runtime rather than satisfying manifest peer checks; `S1` records all emitted peer warnings, and `S3` verifies `pnpm lint` separately from Next's TS 7 CLI check (`experimental.useTypeScriptCli: true`). Existing `README.md:9,74` references to `pnpm 10+` and `pnpm.onlyBuiltDependencies` are a minor doc mismatch kept out of production scope for this uplift.

### Concrete example

**1. [`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml) (replaces `package.json` `"pnpm"` and non-auth [`.npmrc`](file:///Users/ptquang86/ws/my-apps/.npmrc)):**

```yaml
autoInstallPeers: true
strictPeerDependencies: false
minimumReleaseAge: 4320
minimumReleaseAgeStrict: true
minimumReleaseAgeIgnoreMissingTime: false

overrides:
  esbuild: 0.28.2
  joi: 17.13.9
  graphql: ^17.1.0
  node-forge: ^1.4.4

allowBuilds:
  esbuild: true
  fsevents: true
  sharp: true
  unrs-resolver: true
```

*(Note: `minimumReleaseAgeExclude` is intentionally omitted/empty, `trustLockfile` stays at default `false`, and `referenceTime` is intentionally omitted from `pnpm-workspace.yaml` so future upgrades advance normally.)*

**1b. Scoped `S1` config check, lockfile-only resolution, frozen install, and full lockfile audit:**

```sh
(
  export PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z
  pnpm config list --json
  pnpm install --lockfile-only --no-trust-lockfile &&
  pnpm install --frozen-lockfile --no-trust-lockfile
)
# Then audit ALL YAML documents in pnpm-lock.yaml (boot document + project packages):
# every resolved package@version (including optional/platform and packageManagerDependencies)
# must have npm time[version] <= "2026-12-13T00:27:52Z" (fetch from npm if missing; fail on unknown or newer).
```

**2. [`package.json`](file:///Users/ptquang86/ws/my-apps/package.json) key updates (removing `"pnpm"` block):**

```json
{
  "packageManager": "pnpm@12.29.0",
  "engines": {
    "node": "^22.22.2 || ^24.15.0 || >=26.0.0",
    "pnpm": ">=12"
  },
  "dependencies": {
    "@escape.tech/graphql-armor-max-aliases": "^2.6.3",
    "@escape.tech/graphql-armor-max-depth": "^2.4.3",
    "@escape.tech/graphql-armor-max-tokens": "^2.5.2",
    "@graphql-tools/schema": "^11.0.10",
    "@graphql-yoga/plugin-response-cache": "^4.2.0",
    "@tanstack/react-query": "^5.108.7",
    "graphql-yoga": "^6.2.0",
    "next": "16.5.1",
    "passkit-generator": "^3.7.1",
    "postgres": "^4.3.0"
  },
  "devDependencies": {
    "@next/bundle-analyzer": "^16.5.1",
    "@playwright/test": "^1.66.0",
    "@types/node": "^26.6.12",
    "@types/react": "19.3.3",
    "eslint": "10.17.0",
    "eslint-config-next": "16.5.1",
    "tsx": "^4.23.16"
  },
  "optionalDependencies": {
    "@next/swc-darwin-arm64": "16.5.1"
  }
}
```

**3. [`Dockerfile`](file:///Users/ptquang86/ws/my-apps/Dockerfile) (`base` & `deps` stages):**

```dockerfile
RUN corepack enable && corepack prepare pnpm@12.29.0 --activate

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
```

**4. [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts) (`createClient`, proxy unchanged), `db/index.test.ts` (`T1`/`T2`), & conditional ascending cursor fix (`lib/money-services/transactions.ts:351` only if repro confirms):**

```ts
// db/index.ts (keep db Proxy at lines 84–93 unchanged)
  return postgres(connectionString, {
    max,
    prepare: false,
    infer: true,
    idle_timeout: 30,
    connect_timeout: 5,
    max_lifetime: 60 * 30,
```

```ts
// db/index.test.ts — T1 isolated child inspection (dummy DATABASE_URL, no DATABASE_MAINTENANCE_URL)
// Trigger lazy construction without opening a socket, then read test-local typed global client
// (never db.$client.options, because db Proxy binds functions and drops own properties):
void db.select;
const globals = globalThis as unknown as {
  __money_pg_client?: {
    options: {
      infer?: boolean;
      prepare?: boolean;
      parsers: Record<string, (v: unknown) => unknown>;
      serializers: Record<string, (v: unknown) => unknown>;
    };
  };
};
assert.equal(globals.__money_pg_client?.options.infer, true); // Red on v4.3.0 is infer === false
assert.equal(globals.__money_pg_client?.options.prepare, false);

// db/index.test.ts — T2 live inspection (after live withBypassRls against disposable PG 18)
const iso = "2026-12-16T00:00:00.000Z";
const [row] = await db.execute(
  sql`SELECT ${iso}::timestamptz AS ts, '2026-12-16'::date AS d, true AS b, '9007199254740993'::int8 AS n, ${JSON.stringify({ ok: true })}::jsonb AS j`,
);
await withBypassRls(async () => {
  await db.execute(sql`SELECT 1`);
});
const maintGlobals = globalThis as unknown as {
  __money_maintenance_db_instance?: { $client: { options: { infer?: boolean; prepare?: boolean } } };
};
assert.equal(maintGlobals.__money_maintenance_db_instance?.$client.options.infer, true);
assert.equal(maintGlobals.__money_maintenance_db_instance?.$client.options.prepare, false);
```

```ts
// lib/money-services/transactions.ts:351 (only after repro + failing test on 3.4.9 and 4.3.0)
// Replace: sql`${moneyTransaction.occurredAt} > ${occurredAt}`
gt(moneyTransaction.occurredAt, occurredAt)
```

**5. Standalone Yoga anonymous POST verification matrix (`/api/graphql` & `/api/graphql/baby`):**

```http
POST /api/graphql HTTP/1.1
Accept: application/graphql-response+json
Content-Type: application/json
x-request-id: verify-money-prop

{"query":"{ __typename moneyTransaction(id:\"00000000-0000-4000-8000-000000000001\") }"}
```

| Endpoint & query | `onError` payload field | Expected HTTP & body after uplift |
|---|---|---|
| Money `/api/graphql`: `{ __typename moneyTransaction(id:"00000000-0000-4000-8000-000000000001") }` | omitted, then `"PROPAGATE"` | HTTP 200; `data.__typename === "Query"`; `data.moneyTransaction === null`; 1 error at `["moneyTransaction"]` with `extensions.requestId` matching `x-request-id` (Money returns `UNAUTHORIZED`). |
| Baby `/api/graphql/baby`: `{ __typename babyOpenSleep { __typename } }` | omitted, then `"PROPAGATE"` | HTTP 200; `data.__typename === "Query"`; `data.babyOpenSleep === null`; 1 error at `["babyOpenSleep"]` with `extensions.requestId` matching `x-request-id` (record baseline `INTERNAL_SERVER_ERROR` masking separately). |
| Both endpoints | `"HALT"` | Operation halts on field error: `data: null` and 1 error with matching `extensions.requestId` and no internal details. |
| Both endpoints | `"NULL"`, then `"BOGUS"` | HTTP 400 for each (`"NULL"` returns `extensions.code === "ON_ERROR_UNSUPPORTED"`); neither executes the operation; matching `extensions.requestId` and no internal details. |
| Both endpoints | over-limit (`depth > 10`, `tokens > 1000`, `aliases > 15`) & `{ __schema { queryType { name } } }` in prod | Rejected (check status + error body + matching `extensions.requestId` + no internal details); introspection returns `"GraphQL introspection is disabled in production"`. |

### Pros & Cons

- **Pros:**
  - Satisfies settled decisions `D1` (`postgres@^4.3.0` + stable Drizzle) and `D2` (`pnpm@12.29.0`) without ORM pre-release churn or schema rewrites.
  - Enforces the fixed `2026-12-13T00:27:52Z` UTC cutoff (`minimumReleaseAge: 4320`, `minimumReleaseAgeStrict: true`, `minimumReleaseAgeIgnoreMissingTime: false`, empty `minimumReleaseAgeExclude`, `--no-trust-lockfile`, run-scoped `PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z`, and full multi-document lockfile audit) while keeping future upgrades free to advance.
  - Verifies the real `drizzle-kit` runtime driver, migration journal idempotency (`0057_money_ledger_integrity`), raw vs. mapped Drizzle serialization, non-skipped live DB suites, and Yoga `6.2.0` `onError` behavior instead of relying on unverified assumptions.
- **Cons:**
  - `drizzle-orm@0.45.4` + `postgres@4.3.0` relies on `infer: true` + `Proxy`-backed `transparentParser` rather than Drizzle v1.0 RC's native v4 codecs, so all required DB checks (`T1`, `T2`, maintenance roles, `0056`/`0057` reconciled ledger savepoints/audit/recurrence, 5 other mandatory live suites, and conditional `transactions.ts:351` repro) must pass with zero unexplained skips before completion.
  - `pnpm@12.29.0` updates `pnpm-lock.yaml` and requires local `corepack prepare pnpm@12.29.0 --activate` (or `pnpm@12.29.0` on `PATH`).

---

## Option B

### How it works

Upgrade `drizzle-orm` to pre-release `1.0.0-rc.6` and `drizzle-kit` to `1.0.0-beta.22` alongside `postgres@^4.3.0` so Drizzle uses its new v4-aware `postgresJsCodecs` without `infer: true`, while keeping `.npmrc` and `package.json` `"pnpm"` as-is (which fails or gets silently ignored under `pnpm@12.29.0`).

### Concrete example

```json
{
  "dependencies": {
    "drizzle-orm": "1.0.0-rc.6",
    "postgres": "^4.3.0"
  },
  "devDependencies": {
    "drizzle-kit": "1.0.0-beta.22"
  }
}
```

### Pros & Cons

- **Pros:** Uses `drizzle-orm`'s native v4 `postgresJsCodecs` path instead of `infer: true`.
- **Cons:** Violates `D1` / `D4` (introduces pre-release ORM/CLI breaking changes across `db/schema/*` and `drizzle.config.ts`), and leaving `pnpm` settings in `package.json` / `.npmrc` breaks `overrides`, `allowBuilds`, and peer resolution in `pnpm@12.29.0`.

---

## Recommendation

**Choose Option A (Direct implementation)** — it matches all settled Grill decisions (`D1`–`D6`, including `D1.1a`), upgrades every eligible package (`>= 72h` UTC), keeps `drizzle-orm` and `drizzle-kit` on stable releases, completes the `pnpm` 12 configuration migration, and closes all API and DB verification gaps.

### File-to-role map & walkthrough

| File | Role | Change |
|------|------|--------|
| [`package.json`](file:///Users/ptquang86/ws/my-apps/package.json) | Root manifest & toolchain pin | Bump 18 eligible package specs (`D1`, `D3`, `D5`, `D6`), set `packageManager: "pnpm@12.29.0"` (`D2`), set `engines.pnpm: ">=12"`, remove `"pnpm"` block (`D2.1`). |
| [`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml) | `pnpm` 12 workspace settings | Hold `overrides` (`esbuild: 0.28.2`, `joi: 17.13.9`, `graphql: ^17.1.0`, `node-forge: ^1.4.4`), `allowBuilds`, `autoInstallPeers: true`, `strictPeerDependencies: false`, `minimumReleaseAge: 4320`, `minimumReleaseAgeStrict: true`, and `minimumReleaseAgeIgnoreMissingTime: false` (no `minimumReleaseAgeExclude`, no hardcoded `referenceTime`) (`D2.1`, `D5`, `D6`). |
| [`.npmrc`](file:///Users/ptquang86/ws/my-apps/.npmrc) | Auth/registry config (removed if empty) | Remove `auto-install-peers` and `strict-peer-dependencies` (ignored/disallowed in `pnpm` 12 non-auth `.npmrc`; `D2.1`). |
| [`Dockerfile`](file:///Users/ptquang86/ws/my-apps/Dockerfile) | Container build & migrator image | Update `corepack prepare pnpm@12.29.0 --activate` (`D2`) and `COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./` (`D2.1`), consuming the verified frozen lockfile in `deps`, webpack `builder`, `migrator`, and `runner`. |
| [`pnpm-lock.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-lock.yaml) | Reproducible dependency lockfile | Regenerated via `pnpm@12.29.0 install --lockfile-only --no-trust-lockfile` + `--frozen-lockfile --no-trust-lockfile` under `PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z`; audit all YAML documents (boot + project, direct/transitive/optional/platform) against `<= 2026-12-13T00:27:52Z`, verify single `graphql@17.1.0`, and record resolved `postgres` version for app and `drizzle-kit`. |
| [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts) | Shared Drizzle + `postgres` pool | Pass `infer: true` in `createClient` (`D1.1a`); keep `db` Proxy (`lines 84–93`) unchanged. |
| `db/index.test.ts` | Driver & codec seam tests | `T1`: spawns isolated child process with dummy `DATABASE_URL` (no `DATABASE_MAINTENANCE_URL`), triggers `void db.select`, and checks `infer: true` / `prepare: false` / `transparentParser` identity on test-local typed `globalThis.__money_pg_client` (no cache bleed). `T2`: live disposable PG 18 checks for raw `${iso}::timestamptz` + JSONB `db.execute`, mapped Drizzle `Date`/object round-trip, and unbound `globalThis.__money_maintenance_db_instance.$client.options` after live `withBypassRls` (cleaning cached globals in `finally`). |
| [`lib/money-services/transactions.ts`](file:///Users/ptquang86/ws/my-apps/lib/money-services/transactions.ts#L351) *(conditional)* | Ascending cursor query | **Only if repro on `3.4.9` and `4.3.0` fails:** add failing repro test first (unit/service + E2E only if UI sends `cursor`), then replace raw `Date` interpolation with `gt(moneyTransaction.occurredAt, occurredAt)`. |

### End-to-end execution walkthrough

1. **Pre-`S1` baseline (`T2b`), then `pnpm@12.29.0` lockfile resolution, config check & audit:** Before modifying `package.json` or `pnpm-lock.yaml`, capture and record the `postgres@3.4.9` `listMoneyTransactions` ascending cursor baseline (`T2b`, including tied `occurredAt` + later row). Then activate `pnpm@12.29.0` (Corepack `0.34.5+` / `0.36.0` invokes `./bin/pnpm.mjs`), apply `pnpm-workspace.yaml` (`minimumReleaseAge: 4320`, `minimumReleaseAgeStrict: true`, `minimumReleaseAgeIgnoreMissingTime: false`, no exclusions, no committed `referenceTime`) and `package.json` updates, and run inside a scoped subshell with `export PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z` (including any retries): (a) verify effective settings via `pnpm config list --json`, (b) run `pnpm install --lockfile-only --no-trust-lockfile` then `pnpm install --frozen-lockfile --no-trust-lockfile` (recording emitted peer warnings), (c) audit every YAML document in `pnpm-lock.yaml` (boot `packageManagerDependencies` + project `packages` including direct, transitive, optional, and platform entries) against npm `time[version] <= 2026-12-13T00:27:52Z` (fetching missing dates from npm; rejecting unknown or post-cutoff versions), and (d) verify single `graphql@17.1.0` and record Node ESM/CJS `postgres` driver resolution from project root, `realpath(node_modules/drizzle-kit/bin.cjs)`, and the built Docker `migrator` stage.
2. **Disposable DB migration & Docker `migrator` parity:** Against a fresh disposable PostgreSQL 18 DB with `DATABASE_MIGRATION_URL` explicitly set in the command environment (overriding `.env` loaded by `drizzle.config.ts:1`), run `pnpm db:migrate` (`scripts/run-drizzle-migrate.mjs:11–23`) through journal entry `0057_money_ledger_integrity` (`db/migrations/meta/_journal.json:405–410`), verify `58` rows in `drizzle.__drizzle_migrations` with last `created_at = 1780900000000` and SHA-256 `dc0bc5eb2fdaa57263458e43ead26750dab7549ce284e81b727fe2e2fb98dc67`, then build Docker `migrator` using the same verified frozen `pnpm-lock.yaml` and rerun (`node ./node_modules/drizzle-kit/bin.cjs migrate` per `Dockerfile:23–29` with explicit `DATABASE_MIGRATION_URL`), confirming count and ordered `(hash, created_at)` pairs are unchanged and recording which DB connection path (direct PostgreSQL vs PgBouncer) was exercised. Also prepare a separate disposable PostgreSQL 18 legacy fixture migrated only through `0056_investment_quote_refresh` (with `docker/postgres-init.sql` roles) for the `0056` ledger run.
3. **Database runtime, `0056`/`0057` ledger reconciliation, & mandatory live suites (`db/index.ts`):**
   - **`T1` (`db/index.test.ts`):** Runs inside its own spawned child process with dummy `DATABASE_URL` and no `DATABASE_MAINTENANCE_URL`, triggers `void db.select`, and verifies `infer: true` (`infer === false` before the `db/index.ts` change), `prepare: false`, and `transparentParser` identity via test-local typed `globalThis.__money_pg_client` (never `db.$client.options`, leaving the production `db` Proxy unchanged).
   - **`T2` (`db/index.test.ts`):** Runs against the disposable `0057` PostgreSQL 18 fixture (`DATABASE_URL` with `money_app` login, `DATABASE_MAINTENANCE_URL` with `money_maintenance` login; local/disposable URL guard + global cache cleanup in `finally`), verifying raw `${iso}::timestamptz` + `${JSON.stringify({ ok: true })}::jsonb` `db.execute`, mapped Drizzle `timestamp`/`jsonb` exact `Date` instant and object contents, and `infer: true` / `prepare: false` on unbound `globalThis.__money_maintenance_db_instance.$client.options` after a live `withBypassRls` call.
   - **Ledger `0056` vs `0057` two-run verification (`lib/money-ledger-db.test.ts`, 37 cases total):** Enforce local URL, port, `/money_ledger_test(?:_[a-z0-9]+)?` pathname, matching host/pathname, and `money_app` login checks (`lib/money-ledger-db.test.ts:13–24`).
     - **`0056` run:** Point `MONEY_LEDGER_TEST_ADMIN_URL` and `MONEY_LEDGER_TEST_APP_URL` (`money_app`) at the separate `0056` fixture, set `MONEY_LEDGER_TEST_LEGACY=1`, and run `pnpm exec tsx --import ./scripts/test-env.mjs --test --test-name-pattern='^(A1 audit|B1 upgrade|B3-core)' lib/money-ledger-db.test.ts` (**3 passed, 0 skipped**; excludes `B1 new writes`).
     - **`0057` run:** Point `MONEY_LEDGER_TEST_ADMIN_URL`, `MONEY_LEDGER_TEST_APP_URL` (`money_app`), and `DATABASE_MAINTENANCE_URL` (`money_maintenance`) at the separate `0057` fixture with `MONEY_LEDGER_TEST_LEGACY` unset, and run `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts` (**35 passed, 2 deliberate `0056`-only skips** for `A1 audit` and `B1 upgrade`). Reconcile by test name across both runs so all **37** cases pass at least once with zero unexplained skips.
   - **Other five mandatory live suites (0 skips, matching disposable `0057` databases and listed credentials):** `db/maintenance.test.ts:31–55` (`TEST_RECURRENCE_DATABASE_URL` `money_app` + `TEST_MAINTENANCE_DATABASE_URL` `money_maintenance`), `lib/graphql/money-yoga.test.ts:57–86` (`DATABASE_URL` `money_app`), `lib/bootstrap-postgres.test.ts:7–22` (`BOOTSTRAP_TEST_ADMIN_URL` admin + `DATABASE_URL` `money_app` on the same DB), `lib/investment-services/quote-refresh-postgres.test.ts:8–62` (`QUOTE_TEST_ADMIN_URL` admin + `DATABASE_URL` `money_app` + `DATABASE_MAINTENANCE_URL` `money_maintenance` on the same DB), and `lib/loans-services/reminders-postgres.test.ts:8–148` (`LOAN_REMINDER_TEST_DATABASE_URL` admin + `DATABASE_MAINTENANCE_URL` `money_maintenance` + distinct `DATABASE_URL` `money_app` on an empty/clean `0057` disposable DB).
   - **Cursor check (`T2b`):** Using the `postgres@3.4.9` baseline captured prior to `S1`, reproduce `transactions.ts:351` page-2 ascending cursor + tied `occurredAt` + later row on `4.3.0` with `infer: true` (`error.cause` via `pg-core/session.js:36–42`); retain a failing test before any `gt(...)` fix.
4. **API, build, Docker `runner`, Wallet & standalone Yoga checks (`next@16.5.1`, `graphql-yoga@6.2.0`, `eslint@10.17.0`):** Run `pnpm lint` (via `scripts/resolve-typescript6.cjs`) separately from Next's TS 7 CLI check (`pnpm typecheck`, `experimental.useTypeScriptCli: true`), `pnpm test` (`node scripts/run-unit-tests.mjs`, which discovers `db/*.test.ts` and runs all unit files + all 6 `MODULE_MOCK_FILES`), `pnpm test:module-mocks` (the 4-file `package.json:18` subset), `pnpm build` (default Turbopack `standalone`), and separately build + smoke the Docker `runner` target (`Dockerfile:14–21,31–41`, exercising `--webpack`, standalone output, `public`, and `.next/static`, recording DB connection path if exercised). Run a disposable test-only signing smoke of `buildApplePass` (`lib/apple-wallet/pass.ts:42–98`) with ephemeral certs to cover `passkit-generator@3.7.1` + `joi@17.13.9` + `node-forge@1.4.4` (since `apple-wallet.test.ts` uses `fakePassBuffer`; keep `node-forge@1.4.5` excluded by `D6` and reassess once eligible). Boot `.next/standalone/server.js` with explicit non-production/disposable env (no `.env` dev DB target) and execute repeatable anonymous JSON POST checks against `/api/graphql` and `/api/graphql/baby` (omitted, `PROPAGATE`, `HALT`, `NULL`, invalid `onError`, `x-request-id`, non-disclosure, limits, production introspection, and bundle schema execution), logging baseline observations (`babyOpenSleep`/`babyProfile` `INTERNAL_SERVER_ERROR` masking, `/api/graphql/{investment,loans,savings}` route/Yoga behavior) separately from uplift results.

### Primary source references

- `pnpm` 12 config migration, settings, CLI flags, & lockfile format (`pnpm-workspace.yaml`, `minimumReleaseAge`, `minimumReleaseAgeStrict`, `minimumReleaseAgeIgnoreMissingTime`, `minimumReleaseAgeExclude`, `referenceTime` / `PNPM_CONFIG_REFERENCE_TIME`, `trustLockfile` / `--no-trust-lockfile`, `--lockfile-only`, `allowBuilds`, `config list`, two-document lockfile): [pnpm.io/configuring](https://pnpm.io/configuring) · [pnpm.io/settings/dependency-resolution](https://pnpm.io/settings/dependency-resolution) · [pnpm.io/settings/peer-dependencies](https://pnpm.io/settings/peer-dependencies) · [pnpm.io/settings/build](https://pnpm.io/settings/build) · [pnpm.io/cli/install](https://pnpm.io/cli/install) · [pnpm.io/cli/config](https://pnpm.io/cli/config) · [pnpm.io/lockfile](https://pnpm.io/lockfile) · [pnpm.io/package_json#devenginespackagemanager](https://pnpm.io/package_json#devenginespackagemanager) · [v12.23.0](https://github.com/pnpm/pnpm/releases/tag/v12.23.0) · [v12.29.0](https://github.com/pnpm/pnpm/releases/tag/v12.29.0)
- `postgres` v4.0.0–v4.3.0 (`infer: true`, `sql.array()` removal, `options.parsers`/`serializers` `Proxy`, `types.js`, `connection.js`): [v4.0.0](https://github.com/porsager/postgres/releases/tag/v4.0.0) · [v4.3.0](https://github.com/porsager/postgres/releases/tag/v4.3.0) · [`src/index.js#L727-L731`](https://github.com/porsager/postgres/blob/v4.3.0/src/index.js#L727-L731) · [`src/types.js#L335-L346`](https://github.com/porsager/postgres/blob/v4.3.0/src/types.js#L335-L346) · [`src/connection.js#L430-L539`](https://github.com/porsager/postgres/blob/v4.3.0/src/connection.js#L430-L539)
- Next.js `16.5.0` / `16.5.1` & local Next docs: [v16.5.0](https://github.com/vercel/next.js/releases/tag/v16.5.0) · [v16.5.1](https://github.com/vercel/next.js/releases/tag/v16.5.1) · [`node_modules/next/dist/docs/index.md`](file:///Users/ptquang86/ws/my-apps/node_modules/next/dist/docs/index.md)
- GraphQL Yoga `6.2.0`, `@graphql-yoga/plugin-response-cache` `4.2.0`, `@graphql-tools/schema` `11.0.10`, & Armor: [graphql-yoga@6.2.0](https://github.com/graphql-hive/graphql-yoga/releases/tag/graphql-yoga%406.2.0) · [response-cache@4.2.0](https://github.com/graphql-hive/graphql-yoga/releases#%40graphql-yoga%2Fplugin-response-cache%404.2.0) · [graphql-tools schema](https://github.com/ardatan/graphql-tools/releases/tag/release-1796043679422) · [graphql-armor releases](https://github.com/Escape-Technologies/graphql-armor/releases)
- `passkit-generator` `3.7.1`: [v3.7.1](https://github.com/alexandercerutti/passkit-generator/releases/tag/v3.7.1)

---

## Test seams & boundaries

- **Public seams:**
  - `db/index.ts` (`db`, `withWorkspaceRls`, `withBypassRls`, `withDbTransaction`, `withDbSavepoint`) and `drizzle(client, { schema })` constructor behavior.
  - `lib/money-services/transactions.ts` (`listMoneyTransactions` cursor seam).
  - Canonical HTTP GraphQL routes `/api/graphql` ([`app/api/graphql/route.ts`](file:///Users/ptquang86/ws/my-apps/app/api/graphql/route.ts) → `handleMoneyGraphQL`) and `/api/graphql/baby` ([`app/api/graphql/baby/route.ts`](file:///Users/ptquang86/ws/my-apps/app/api/graphql/baby/route.ts) → `handleBabyGraphQL`).
  - CLI/container entry points: `pnpm config list --json`, `pnpm install --lockfile-only --no-trust-lockfile`, `pnpm install --frozen-lockfile --no-trust-lockfile`, `pnpm db:migrate`, Docker `migrator` (`Dockerfile:23–29`) and Docker `runner` (`Dockerfile:31–41`), `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:module-mocks`, `pnpm build`, and standalone `server.js`.
- **External boundaries vs. real internals:**
  - `T1` spawns an isolated child process using real `postgres` + `drizzle-orm` objects with a dummy `DATABASE_URL` and no `DATABASE_MAINTENANCE_URL`, triggering `void db.select` and inspecting a test-local typed view of `globalThis.__money_pg_client` (leaving the production `db` Proxy unchanged, with zero `globalForMoney` cache leak).
  - `T2`, migrations, and live suites run against real disposable PostgreSQL 18 databases with explicit local URLs (`DATABASE_MIGRATION_URL` / disposable role URLs) so unintended DB targets are never hit: `lib/money-ledger-db.test.ts` runs across separate `0056` (legacy) and `0057` (current) fixtures reconciling all 37 cases by test name with zero unexplained skips, and the other five required live DB suites (`db/maintenance.test.ts`, `lib/graphql/money-yoga.test.ts`, `lib/bootstrap-postgres.test.ts`, `lib/investment-services/quote-refresh-postgres.test.ts`, `lib/loans-services/reminders-postgres.test.ts`) run with zero skips.
  - `T3` Yoga contract checks run real anonymous HTTP `POST` requests against the built standalone production server.

---

## Never-cut floor

- **72-hour release age gate:** Never install or resolve any package version published after `2026-12-13T00:27:52Z`; keep `minimumReleaseAge: 4320`, `minimumReleaseAgeStrict: true`, and `minimumReleaseAgeIgnoreMissingTime: false` in [`pnpm-workspace.yaml`](file:///Users/ptquang86/ws/my-apps/pnpm-workspace.yaml) with no `minimumReleaseAgeExclude` and no hardcoded `referenceTime` (keeping future upgrades free to advance); scope `PNPM_CONFIG_REFERENCE_TIME=2026-12-16T00:27:52Z` to `S1` (including retries), keep `--no-trust-lockfile`, and audit every document of `pnpm-lock.yaml` (boot + project, direct/transitive/optional/platform) against npm `time[version] <= 2026-12-13T00:27:52Z` before Docker `deps`/`migrator`/`runner` consume the frozen lockfile.
- **DB & RLS safety:** Keep `prepare: false`, `infer: true`, ALS transaction scoping, the `db` Proxy (`db/index.ts:84–93`), and separate maintenance login enforcement intact in [`db/index.ts`](file:///Users/ptquang86/ws/my-apps/db/index.ts).
- **Migration & reconciled live DB verification:** Record actual `drizzle-kit` / Docker `migrator` driver resolution, verify `pnpm db:migrate` + Docker `migrator` journal idempotency through `0057_money_ledger_integrity` (`58` rows, `1780900000000`, SHA-256 `dc0bc5eb...`) on an explicit disposable `DATABASE_MIGRATION_URL`, reconcile all 37 `lib/money-ledger-db.test.ts` cases across separate `0056` and `0057` PostgreSQL 18 fixtures with zero unexplained skips, and pass all five other mandatory live DB suites with zero skips.
- **Repro-first bugfix rule (`AGENTS.md`):** Capture the `postgres@3.4.9` `listMoneyTransactions` ascending cursor baseline **before `S1` replaces dependencies**, then reproduce `lib/money-services/transactions.ts:351` on `4.3.0` (`infer: true`, inspecting `error.cause` and exact ordered IDs across tied `occurredAt` + later row) and add failing tests before modifying production code.
- **GraphQL contract & non-disclosure:** Verify `onError` (`PROPAGATE`, `HALT`, `NULL`, invalid), `x-request-id` error correlation, production error masking, limits, and production introspection on both canonical endpoints in standalone production mode.
- **Dirty-tree preservation:** Never modify or revert pre-existing uncommitted work (`app/(shell)/investments/page.tsx`, `components/*`, `lib/*`, `docker-compose-db.yml`, `e2e/*`).

---

## Proposed Has (orchestrator applies to card)

Matches existing `00-run.md` flags (no Has flip).

## Has API / DB (proposed)

- `Has UI`: `no`
- `Has API`: `yes`
- `Has DB`: `yes`
- `Has auth/PII/schema`: `no`

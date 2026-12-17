**Result:** clean

# DB design review after the cutoff revision

No Critical or Major DB findings remain. The previous clean verdict stands. D1.1a supersedes D1.1. The revised S1 keeps the cursor baseline ahead of dependency changes, audits the lockfile, then checks driver resolution in the app, Kit and Docker. S2 retains both cached clients, both ledger fixtures and the other five live suites.

## What changed

The fixed cutoff is `2026-12-13T00:27:52Z`. S1 scopes the reference time to this run and retries, checks the boot and project lockfile documents, and requires Docker to consume the verified frozen lockfile. The proposed overrides leave postgres and Drizzle alone. The lockfile audit does not establish which driver Kit loads. S1 still requires that separate check. See `02-analysis.md:28,73–82`, `02b-grill.md` D1, D1.1a and D2, `03-design.md:44–87,126–134,265–266` and `04-tasks.md:7,13–14`.

## Prior findings

**Cached clients resolved.** I repeated the dummy URL probe without opening a socket on Node 22.23.3, postgres 3.4.9 and Drizzle 0.45.4. After `void db.select`, `globalThis.__money_pg_client` matched the unbound instance’s client. Preparation was off and all five identity checks passed. The proxy bound the client function, leaving `db.$client.options` undefined.

T1 uses an isolated child to inspect the cached client. Expect inference off on 4.3.0 before the edit, then on with preparation still off. T2 checks the unbound maintenance instance after a live `withBypassRls` call, preserving login checks, role switching and transaction scope. Keep local URL guards and cleanup in `finally`. See `db/index.ts:18–93,122–139`, `03-design.md:136–179,268–269`, `04-tasks.md:21–22` and the [v4 defaults](https://github.com/porsager/postgres/blob/v4.3.0/src/index.js#L504-L511).

**Ledger coverage resolved.** I applied the planned filter and skip guards to all 37 test names. These are expected counts from source inspection.

| PostgreSQL 18 fixture | Expected passes | Required coverage |
|---|---:|---|
| Through 0056 | 3 | Set the legacy flag to 1. Select A1 audit, B1 upgrade and B3-core. B1 applies 0057 inside a transaction that rolls back. |
| Through 0057 | 35 | Unset the legacy flag and supply matching maintenance credentials. Include B1 new writes. Only A1 audit and B1 upgrade skip. |

B3-core is the only overlap. Reconcile actual passes by name and reject unexplained skips. Keep the local host, explicit port, matching database and login guards. See `lib/money-ledger-db.test.ts:10–38,96–123,156–211,263–310,716–757`, `03-design.md:270–273,296,305` and `04-tasks.md:14,22`.

The five other suites retain their required credentials and zero-skip rule. Use a clean current fixture for reminders. See `db/maintenance.test.ts:31–55`, `lib/graphql/money-yoga.test.ts:57–85`, `lib/bootstrap-postgres.test.ts:7–22`, `lib/investment-services/quote-refresh-postgres.test.ts:8–62` and `lib/loans-services/reminders-postgres.test.ts:8–16`.

**Migration driver and journal resolved.** ESM and CommonJS resolution from both the root and Kit’s real binary path found postgres 3.4.9 and no `pg`. Kit 0.31.11 lists postgres only in development dependencies. It checks `pg` first and, if it selects postgres, creates its own client with `max: 1`. The app’s inference option does not reach it. Record the actual selection and version after frozen install and in Docker. See installed `drizzle-kit/package.json:51,104`, `bin.cjs:78876,78945–78965` and `pnpm-lock.yaml:5039–5048`.

Installed Drizzle’s `readMigrationFiles` returned 58 entries in increasing timestamp order. Entry 0057 ends at `1780900000000` with SHA-256 `dc0bc5eb2fdaa57263458e43ead26750dab7549ce284e81b727fe2e2fb98dc67`. S1 supplies an explicit disposable `DATABASE_MIGRATION_URL` to the CLI and Docker rerun on the same database. Compare the count and ordered hash/timestamp pairs and record the connection path. See `drizzle.config.ts:1–11`, `scripts/run-drizzle-migrate.mjs:11–23`, `Dockerfile:23–29`, `db/migrations/meta/_journal.json:397–410`, installed Drizzle `migrator.js:11–25`, `pg-core/dialect.js:44–72` and `04-tasks.md:13`.

**T2 serialization resolved.** The [v4 options proxy](https://github.com/porsager/postgres/blob/v4.3.0/src/index.js#L727-L731) forwards Drizzle’s identity overrides. [Type inference](https://github.com/porsager/postgres/blob/v4.3.0/src/types.js#L335-L346) chooses parameter types. [Wire serialization](https://github.com/porsager/postgres/blob/v4.3.0/src/connection.js#L523-L539) still requires encoded values. T2 binds ISO text and stringified JSON with explicit casts. It checks timestamp text by instant, date text, boolean true, exact int8 string `9007199254740993` and parsed JSONB. Mapped columns separately check a Date with the same instant and full object contents. See `04-tasks.md:22` and installed Drizzle `postgres-js/driver.js:15–22,43–46`, `postgres-js/session.js:30–53`, `pg-core/columns/timestamp.js:30–36` and `jsonb.js:17–27`.

**T2b remains conditional.** My offline probe of the installed Drizzle dialect produced a Date for the raw ascending comparison and ISO text for `gt`. After the identity serializer, only the Date caused `Buffer.byteLength` to throw `ERR_INVALID_ARG_TYPE`. This supports the suspected failure mechanism. Actual page-two behavior is still unverified. The blanket attribution in `03-design.md:34` is too broad. Follow line 35 and `04-tasks.md:7,23` and attribute only matching failures to the baseline. Capture ordered IDs across a tie and a later row on 3.4.9 before S1 and on 4.3.0 with inference enabled. Inspect the wrapped cause and retain a failing test before any confirmed fix. GraphQL forwards the query. The inspected UI sends page numbers, so E2E depends on finding a UI cursor caller.

See `lib/money-services/transactions.ts:334–374`, `lib/money-query-options.ts:670–708`, `lib/graphql/money-resolvers.ts:840–850`, installed Drizzle `pg-core/session.js:36–42` and postgres `src/connection.js:958–964`, `src/bytes.js:21–24`.

## Caller compatibility and limits

No additional required edit surfaced in the four scripts listed at `03-design.md:30`, the four direct test clients or `e2e/money-ledger.spec.ts:193–194,557–571`. I found no removed array helper or unsafe manual transaction. Independent owner clients keep the [JSON helper](https://github.com/porsager/postgres/blob/v4.3.0/src/index.js#L166-L171). The [4.3.0 type exports](https://github.com/porsager/postgres/blob/v4.3.0/types/index.d.ts#L901-L913) cover installed Drizzle’s `postgres-js/driver.d.ts` imports. Keep [v4 module and transaction changes](https://github.com/porsager/postgres/releases/tag/v4.0.0) in scope for typecheck and live savepoint tests.

This was a design review. No install, build, migration, live suite or Docker run was performed. No new decision or Has change is needed.

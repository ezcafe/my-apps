# Grill log

**Result:** frontier-empty

Grill is open until **Result** is `frontier-empty` or `00-run.md` Notes has `grill-skip` with provenance ([grill.md](../references/grill.md) · [SKILL.md — Turn loop](../SKILL.md#turn-loop) · [hitl.md](../references/hitl.md)). `pending` or `skipped` in this file does not close Grill.

## Codebase facts resolved

- `package.json`: Single root manifest; `"packageManager": "pnpm@10.5.2"`, `"engines": { "node": "^22.22.2 || ^24.15.0 || >=26.0.0", "pnpm": ">=10" }`; `pnpm.overrides` pins `esbuild: 0.28.1`, `joi: 17.13.7`, `graphql: ^17.1.0`, `node-forge: ^1.4.4`; `pnpm.onlyBuiltDependencies` lists `esbuild`, `fsevents`, `sharp`, `unrs-resolver`.
- `.npmrc` & `.nvmrc`: `.npmrc` sets `auto-install-peers=true`, `strict-peer-dependencies=false` (no auth/registry settings); `.nvmrc` sets `24.18.1` (local `node -v`: `v22.23.3`, `pnpm -v`: `10.5.2`, `corepack --version`: `0.36.0`).
- `Dockerfile` & `.dockerignore`: Uses `node:22.22-bookworm-slim`, `corepack prepare pnpm@10.5.2 --activate`, `COPY package.json pnpm-lock.yaml .npmrc ./`, `pnpm install --frozen-lockfile`, and `pnpm exec next build --webpack`. `.dockerignore` does not exclude `pnpm-workspace.yaml`.
- `pnpm@12.29.0` & Corepack compatibility (verified from npm tarballs & `pnpm.io`):
  - `corepack@0.34.5` (Node 22.22.0), `0.34.6` (Node 22.22.1), and `0.36.0` (local) all map `pnpm >=11.0.0` to `./bin/pnpm.mjs`, which `pnpm@12.29.0` ships specifically for Corepack.
  - Starting in pnpm v11/v12 (`pnpm.io`), `package.json`'s `"pnpm"` section (`overrides`, `onlyBuiltDependencies`) is ignored, `onlyBuiltDependencies` was replaced by `allowBuilds`, and `.npmrc` is restricted to auth/registry settings (`autoInstallPeers`, `strictPeerDependencies`, `overrides`, `allowBuilds`, and `minimumReleaseAge` live in `pnpm-workspace.yaml`, where pnpm 12 rejects unrecognized keys).
- `next.config.ts` & `eslint.config.mjs`: Uses `output: "standalone"`, `experimental.useTypeScriptCli: true`, `ESLint 10` via `@eslint/compat` (`fixupConfigRules`), and `scripts/resolve-typescript6.cjs` shim (`@typescript/typescript6` + `typescript@7.0.2`).
- `db/index.ts` & `db/schema/*`: Uses `drizzle-orm@0.45.4` (`drizzle-orm/postgres-js`) with `postgres(connectionString, { prepare: false, ... })`; `db/schema/loans.ts:164` uses `date("notification_day")` (all other date/time columns use `timestamptz`). Direct `postgres(...)` calls exist in `scripts/*.mjs`, `lib/*.test.ts`, and `e2e/money-ledger.spec.ts`; none call `sql.array()` and all pass strings, numbers, UUIDs, booleans to typed columns, or `owner.json(...)`.
- `postgres@4.3.0` + `drizzle-orm@0.45.4` + `drizzle-kit@0.31.11` compatibility (verified from `postgres@4.3.0` source, `node_modules/drizzle-orm/postgres-js/driver.js:15–22`, `session.js:30–53`, `node_modules/drizzle-kit/package.json:45–51,104`, `bin.cjs:78876,78945–78965`, and `pnpm-lock.yaml:5039–5048`):
  - `postgres@4.3.0` sets `options.parsers` and `options.serializers` to `Proxy` views over `types.parsers` and `types.serializers`, so `drizzle-orm@0.45.4`'s `construct()` writes `transparentParser` (`(val) => val` on `["1184", "1082", "1083", "1114", "1182", "1185", "1115", "1231"]` + serializers `"114"`, `"3802"`) cleanly without throwing.
  - Setting `infer: true` in `db/index.ts:createClient` restores v3 client-side parameter OID inference (`src/types.js:335–346`: `Date` → `1184`, `boolean` → `16`, `bigint` → `20`, `Uint8Array` → `17`, arrays), but does **not** encode raw `Date` or plain objects (`src/connection.js:523–539` checks serializer output). Raw `db.execute` returns driver rows directly (e.g. `timestamptz`/`date` strings); only mapped Drizzle schema columns (`pg-core/columns/timestamp.js:30–36`, `jsonb.js:17–27`) convert `Date` ↔ ISO string and object ↔ JSON string. Note pre-existing `lib/money-services/transactions.ts:351` interpolates a raw `Date` in `sql\`...\`` on the ascending cursor path (same `Buffer.byteLength` failure on v3 and v4).
  - `node_modules/drizzle-kit/package.json:45–51,104` declares `"postgres": "^3.4.4"` in **devDependencies** only (absent from `pnpm-lock.yaml:5039–5048`). At runtime, `drizzle-kit/bin.cjs:78876,78945–78965` checks `pg` first, then resolves `postgres` from the project/Node resolution graph (`postgres@3.4.9` pre-uplift; expected root `postgres@4.3.0` with `infer: false` post-uplift unless resolution differs) and builds its own `max: 1` client via `drizzle-orm/pg-core/dialect.js:44–72`. Isolation on v3 is **not** guaranteed.
- `lib/graphql/baby-yoga.ts` & `lib/graphql/money-yoga.ts`: Use `makeExecutableSchema` (`@graphql-tools/schema`), `createYoga` (`graphql-yoga`), and `@escape.tech/graphql-armor-*` plugins with `graphql@^17.1.0`. `@graphql-yoga/plugin-response-cache` is declared in `package.json` (`^4.1.1`) and currently unused in app/lib code.
- `lib/apple-wallet/pass.ts`: Uses `passkit-generator` (`3.7.1` pins `joi: 17.13.4` and `node-forge: ^1.4.0`).

## Design tree

<!-- Track nodes as [resolved], [codebase-fact], [auto-default], [frontier], or [blocked-by: <id>]. Close only when no [frontier] or [blocked-by] remains. -->

- `D1` **`postgres` driver uplift target (`^3.4.11` `v3-latest` vs `^4.3.0` `latest`)** — `[resolved]` (`"1B"`: uplift to `postgres@^4.3.0` with stable `drizzle-orm@^0.45.4` + `infer: true` in `db/index.ts`)
  - `D1.1` **`db/index.ts` `infer: true`, direct callers, `drizzle-kit` runtime driver, & live DB / cursor verification** — `[auto-default]` (superseded by `D1.1a`: add `infer: true` in `db/index.ts:createClient`; keep direct `postgres()` callers in `scripts/*.mjs`, tests, and `e2e/money-ledger.spec.ts` unchanged; do not assume `drizzle-kit` retains isolated v3 — record actual resolved driver version for Kit, app, and Docker migrator, verify `pnpm db:migrate` + Docker migrator journal idempotency through `0057_money_ledger_integrity`, verify raw vs mapped serialization + non-skipped live DB suites, and repro `transactions.ts:351` ascending cursor before any fix)
- `D2` **`packageManager` toolchain field (`pnpm@10.5.2` keep vs `10.34.10` / `12.29.0`)** — `[resolved]` (`"2C"`: update to `pnpm@12.29.0` in `package.json` `packageManager` and `Dockerfile` `corepack prepare pnpm@12.29.0 --activate`)
  - `D2.1` **pnpm 12 config migration (`pnpm-workspace.yaml`, `.npmrc`, `engines.pnpm`, & `Dockerfile` `COPY`)** — `[auto-default]` (migrate `overrides` and `onlyBuiltDependencies` → `allowBuilds`, `autoInstallPeers: true`, `strictPeerDependencies: false`, and `minimumReleaseAge: 4320` into `pnpm-workspace.yaml`; remove `package.json` `"pnpm"` and non-auth `.npmrc`; set `engines.pnpm: ">=12"`; update `Dockerfile` `deps` `COPY` to `pnpm-workspace.yaml`)
- `D3` **Spec pin style & explicit manifest bumps** — `[auto-default]` (preserve exact pins on `next`, `eslint-config-next`, `@next/swc-darwin-arm64`, `eslint`, `@types/react`; preserve `^` on caret packages; update `@graphql-tools/schema` from `^11` to `^11.0.10`)
- `D4` **Pre-release & RC-only tracks (`next-auth`, `drizzle-orm`, `drizzle-kit`, `typescript`)** — `[auto-default]` (keep `next-auth` on `^5.0.0-beta.32` instead of downgrading to v4 `4.24.15`; keep `drizzle-orm@^0.45.4`, `drizzle-kit@^0.31.11`, `typescript@^7.0.2` on stable track)
- `D5` **`pnpm-workspace.yaml` `overrides` uplift (`esbuild`, `joi`, `graphql`, `node-forge`)** — `[auto-default]` (bump `esbuild` `0.28.1 → 0.28.2` and `joi` `17.13.7 → 17.13.9` within `17.x` for `passkit-generator` compat; hold `node-forge` at `^1.4.4` because `1.4.5` `< 72h`, enforced by `minimumReleaseAge: 4320`; keep `graphql: ^17.1.0`)
- `D6` **72-hour UTC cutoff enforcement (`2026-12-13T00:27:52Z`)** — `[auto-default]` (exclude `< 72h` releases: `next@16.5.2`, `eslint-config-next@16.5.2`, `@next/bundle-analyzer@16.5.2`, `@next/swc-darwin-arm64@16.5.2`, `@types/react@19.3.4`, `node-forge@1.4.5`; enforce via `minimumReleaseAge: 4320` in `pnpm-workspace.yaml`)

## Round log

### Round 1

❓ **Q1** - **`postgres` driver major uplift (`^3.4.11` vs `^4.3.0`)** *(unlocks: `db/index.ts` driver compatibility and Drizzle alignment)*:
The goal asks for the newest versions released ≥ 72h ago (`postgres@4.3.0`, `latest`, `2026-12-08`), which is a **major rewrite** (`infer: false` default, removes `sql.array()`, stricter transaction state). However, our installed stable `drizzle-orm@0.45.4` still uses v3-style `transparentParser` overrides (`drizzle-orm` reworked `postgres-js` for v4 only in pre-release `1.0.0-rc.5/rc.6`), `drizzle-kit@0.31.11` declares `postgres: ^3.4.4`, and upstream still maintains `v3-latest` (`3.4.11`, `2026-12-08`).
- **Option A (`^3.4.11` `v3-latest`):** Uplift `postgres` within `3.x` for zero ORM/driver mismatch (`drizzle-orm@^0.45.4` / `drizzle-kit@^0.31.11` stay stable). Trade-off: skips the `4.x` major line as a documented exception.
- **Option B (`^4.3.0` + `infer: true` in `db/index.ts`, keeping `drizzle-orm@^0.45.4`):** Takes `4.3.0` while preserving v3 type inference via `infer: true`, requiring full DB test verification against `0.45.4` / `drizzle-kit`.
- **Option C (`^4.3.0` + pre-release `drizzle-orm@1.0.0-rc.6`):** Full v4 alignment, but introduces an RC ORM upgrade with breaking query/filter changes.

➡️ **Uplift `postgres` to `^3.4.11` (`v3-latest`, Option A)** to stay compatible with stable `drizzle-orm@0.45.4` and `drizzle-kit@0.31.11`, and document `4.3.0` as an intentional compatibility exception.

---

❓ **Q2** - **`packageManager` toolchain field (`pnpm@10.5.2`)** *(unlocks: `package.json` `packageManager` and `Dockerfile` alignment)*:
`package.json` sets `"packageManager": "pnpm@10.5.2"` and `Dockerfile` runs `corepack prepare pnpm@10.5.2 --activate`, while local `pnpm` is `10.5.2`. Newer `pnpm` releases exist (`10.34.10` and major `12.29.0`, both `2026-12-10`), and changing `packageManager` affects `corepack`, local CLI, and `Dockerfile`.
- **Option A (Keep `pnpm@10.5.2`):** Treat `packageManager` as host/Docker toolchain out of scope for npm dependency uplift, avoiding `corepack`/Docker churn.
- **Option B (Update to `pnpm@10.34.10` in `package.json` + `Dockerfile`):** Patch/minor uplift within `pnpm` 10.x; requires `corepack`/Docker rebuild.
- **Option C (Update to `pnpm@12.29.0` in `package.json` + `Dockerfile`):** Two-major jump; highest toolchain/lockfile-format churn.

➡️ **Keep `"packageManager": "pnpm@10.5.2"` unchanged (Option A)** as host/Docker toolchain rather than an npm package dependency.

Reply `"yes"` to accept all ➡️ recommendations, or per item (e.g. `"1 Option B, 2 yes"`).

**User reply:** "1B + 2C"

## Material decisions

| ID | Date | Decision and rationale | Supersedes |
|----|------|------------------------|------------|
| `D1` | `2026-12-16` | User settled (`"1B"`): uplift `postgres` to `^4.3.0` while keeping stable `drizzle-orm@^0.45.4` and `drizzle-kit@^0.31.11`. | — |
| `D1.1` | `2026-12-16` | `[auto-default]` Set `infer: true` in `db/index.ts:createClient` so `postgres@4.3.0` retains v3 client-side parameter type inference with `drizzle-orm@0.45.4` (verified `options.parsers`/`serializers` Proxy); keep direct `postgres()` callers in `scripts/`, tests, and E2E unchanged and leave `postgres` un-overridden so `drizzle-kit@0.31.11` keeps isolated `^3.4.4`. | — |
| `D1.1a` | `2026-12-16` | `[auto-default]` Correct `D1.1` after DB review: `drizzle-kit@0.31.11` lists `postgres: ^3.4.4` in `devDependencies` only and resolves root `postgres` (`4.3.0` with `infer: false` expected post-uplift) rather than an isolated v3 copy. Keep `infer: true` in `db/index.ts:createClient` (OID inference only; raw `db.execute` returns driver strings and needs explicit serialized/ISO inputs while mapped columns handle `Date`/objects); verify actual resolved driver in CLI + Docker migrator (`0057_money_ledger_integrity`), run non-skipped live DB suites, and repro `lib/money-services/transactions.ts:351` ascending cursor on both drivers with failing tests before any fix. | `D1.1` |
| `D2` | `2026-12-16` | User settled (`"2C"`): uplift toolchain to `pnpm@12.29.0` in `package.json` (`packageManager`) and `Dockerfile` (`corepack prepare pnpm@12.29.0 --activate`). | — |
| `D2.1` | `2026-12-16` | `[auto-default]` Migrate pnpm config for v12: move `overrides`, `allowBuilds` (replacing `onlyBuiltDependencies`), `autoInstallPeers: true`, `strictPeerDependencies: false`, and `minimumReleaseAge: 4320` (72h guard) to `pnpm-workspace.yaml`; remove `package.json` `"pnpm"` and non-auth `.npmrc`; set `engines.pnpm: ">=12"`; update `Dockerfile` `deps` `COPY` to `pnpm-workspace.yaml`. | — |
| `D3` | `2026-12-16` | `[auto-default]` Preserve exact pins for `next`, `eslint-config-next`, `@next/swc-darwin-arm64`, `eslint`, `@types/react` and `^` ranges for caret deps; bump `@graphql-tools/schema` from `^11` to `^11.0.10` so `package.json` explicitly reflects the uplifted floor. | — |
| `D4` | `2026-12-16` | `[auto-default]` Keep `next-auth` on `^5.0.0-beta.32` (no newer v5 exists; `latest` tag `4.24.15` is a major downgrade) and keep `drizzle-orm@^0.45.4`, `drizzle-kit@^0.31.11`, `typescript@^7.0.2` on latest stable rather than RC/beta tracks. | — |
| `D5` | `2026-12-16` | `[auto-default]` Uplift `pnpm-workspace.yaml` `overrides` `esbuild` (`0.28.1 → 0.28.2`) and `joi` (`17.13.7 → 17.13.9` within `17.x` for `passkit-generator@3.7.1` compatibility); keep `graphql: ^17.1.0` and hold `node-forge: ^1.4.4` (`1.4.5` < 72h, guarded by `minimumReleaseAge: 4320`). | — |
| `D6` | `2026-12-16` | `[auto-default]` Enforce 72h UTC cutoff (`2026-12-13T00:27:52Z`): exclude `next@16.5.2`, `eslint-config-next@16.5.2`, `@next/bundle-analyzer@16.5.2`, `@next/swc-darwin-arm64@16.5.2`, `@types/react@19.3.4`, and `node-forge@1.4.5`. | — |

# Grill log

**Result:** frontier-empty

**Grill open** = ¬Notes `grill-skip` ∧ (no `02b` ∨ Result ≠ `frontier-empty`) (incl. template **`pending`** alone — does not close). **Closed** on Notes `grill-skip` (parent after Parent-relay **or** labeled solo after AskQuestion) **or** Result `frontier-empty` only — Result `skipped` does **not** close — [../grill.md](../grill.md) · [../derive-next.md](../derive-next.md) · [../solo-entry.md](../solo-entry.md) · [../hitl.md](../hitl.md).

## Round log

### Round 1

❓ **Q1** - **Web Push 4.0.0 ESM fix + new unit test**: [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) is the only file importing `web-push` (`import webpush from "web-push"`) and currently has **no unit test**. Because `web-push@4.0.0` switches to native ESM without bundled `.d.ts` files while `@types/web-push@3.6.4` declares named exports only, should we adapt `lib/loans-push-server.ts` cleanly to `web-push@4.0.0`'s ESM exports (no unsafe `any` casts) **and** add a dedicated unit test (`lib/loans-push-server.test.ts`) to verify `tsx` ESM loading and `sendLoanDuePush` behavior?

➡️ Yes — adapt `lib/loans-push-server.ts` to `web-push@4.0.0`'s ESM exports and add `lib/loans-push-server.test.ts` so `pnpm test` verifies the ESM boundary directly.

---

❓ **Q2** - **Package version specifiers (`package.json` ranges vs exact pins)**: [package.json](../../../package.json) currently uses exact pins for `next`, `eslint-config-next`, and `@next/swc-darwin-arm64` (`"16.4.3"`), and caret ranges (`^`) for the other 11 target packages plus `pnpm.overrides.graphql`. Should we keep that existing range style in `package.json` (`"16.4.6"` exact for those 3 Next packages; `"^<target>"` for the remaining 11 and `pnpm.overrides.graphql: "^17.1.0"`) while explicitly resolving `pnpm-lock.yaml` to the exact target versions published before `2026-11-25T13:22:35Z`?

➡️ Yes — keep `package.json`'s existing range convention and pin `pnpm-lock.yaml` strictly to the audited pre-`2026-11-25` target versions (alternative: switch all 14 entries in `package.json` to exact pins without `^`).

---

❓ **Q3** - **Auth/DB-gated checks in the full verification suite**: In [e2e/](../../../e2e/), `baby-care.spec.ts` and `baby-home-option-b.spec.ts` run without login, while the other 7 Playwright specs skip unless `E2E_STORAGE_STATE` (a local Pocket ID cookie jar) is set ([e2e/helpers/auth.ts](../../../e2e/helpers/auth.ts)); similarly, the RLS test in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) skips unless `DATABASE_URL` is configured. Should "verify with full suite" run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:module-mocks`, `pnpm build`, and `pnpm test:e2e`, treating missing-credential E2E/DB skips as expected unless you want to supply local `E2E_STORAGE_STATE` / `DATABASE_URL` during verification?

➡️ Yes — run the full verification commands (`typecheck`, `lint`, `test`, `test:module-mocks`, `build`, and `test:e2e`) and accept repo-standard skips for auth/DB-gated tests if `E2E_STORAGE_STATE` or `DATABASE_URL` is unavailable in the run environment (if you plan to supply a local disposable storageState/DB at test time, note that here).

---

❓ **Q4** - **Narrow `Has DB` from `yes` to `no` on the run card**: `00-run.md` seeded `Has UI / API / DB / auth/PII/schema: yes | yes | yes | no`, while [01-idea.md](./01-idea.md) excludes database schema or feature changes and neither `drizzle-orm`, `drizzle-kit`, nor `postgres` is being upgraded (`drizzle.config.ts` only loads `dotenv/config`). Should `03-design.md` propose updating `Has DB` to `no` (keeping `Has UI: yes` and `Has API: yes`) so review skips unneeded DB schema review, or keep `Has DB: yes`?

➡️ Yes — propose `Has DB: no` in `03-design.md` (keeping `Has UI: yes`, `Has API: yes`, `Has auth/PII/schema: no`), unless you explicitly want a DB review pass on `drizzle.config.ts` / GraphQL resolvers.

#### Round 1 answers (user)

- **Q1 (Web Push 4.0.0 ESM fix + unit test):** Accepted recommendation — adapt [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) cleanly to `web-push@4.0.0`'s ESM exports (no unsafe `any` casts) and add `lib/loans-push-server.test.ts` to verify `tsx` ESM loading and `sendLoanDuePush` behavior.
- **Q2 (Package version specifiers):** Accepted recommendation — keep existing range style in [package.json](../../../package.json) (exact `"16.4.6"` for `next`, `eslint-config-next`, and `@next/swc-darwin-arm64`; `^` for the remaining 11 targets and `pnpm.overrides.graphql`) while pinning `pnpm-lock.yaml` strictly to the audited pre-`2026-11-25` target versions.
- **Q3 (Auth/DB-gated verification):** Accepted recommendation — run the full verification suite (`pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:module-mocks`, `pnpm build`, `pnpm test:e2e`) and accept repo-standard skips when `E2E_STORAGE_STATE` or `DATABASE_URL` are unset.
- **Q4 (`Has DB` narrowing):** Accepted recommendation — propose `Has DB: no` in `03-design.md` (keeping `Has UI: yes`, `Has API: yes`, `Has auth/PII/schema: no`) since no DB driver or schema is upgraded.

## Settled design tree

- **Package target & lockfile boundary:** 14 packages upgraded to audited versions published before `2026-11-25T13:22:35Z` (9 newer packages untouched); `package.json` preserves exact vs `^` convention while `pnpm-lock.yaml` resolves strictly to target versions.
- **Web Push 4.0.0 ESM compatibility:** [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) adapted cleanly to native ESM exports + new `lib/loans-push-server.test.ts` coverage.
- **Verification & review scope:** Full 6-command suite with standard credential-gated skips; card Has narrowed to `UI=yes | API=yes | DB=no | auth/PII/schema=no`.
- **Open frontier:** None (`frontier-empty`).

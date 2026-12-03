# Tasks (TDD-ready)

Each task: behavior, failing test name first, files allowed, done evidence.

## Planned tests

<!-- ≥1 named case → planned tests present (Prefer tdd-review). Empty / N/A → not present. -->

| Case | Failing test name | Covers |
|---|---|---|
| `web-push` ESM import & execution under `tsx` | `loads web-push@4.0.0 ESM exports, exercises VAPID/request generation, and imports sendLoanDuePush cleanly` | Real `"web-push"` (`4.0.0`) ESM runtime execution under `tsx`: invokes `generateVAPIDKeys()` and `generateRequestDetails(...)` (with inline `vapidDetails` options so global module state stays clean and no network request runs), checks `RequestDetails` (`method: "POST"`, `Authorization` header, `endpoint`), and verifies clean import of `@/lib/loans-push-server` |
| Missing VAPID env vars | `sendLoanDuePush returns zeros without fetching subscriptions when VAPID env vars are missing` | `ensureVapidConfigured()` early return `{ sent: 0, failed: 0 }` without invoking `setVapidDetails` or `listSubscriptions` |
| Empty user subscriptions | `sendLoanDuePush configures VAPID and returns zeros when user has no subscriptions` | `setVapidDetails(subject, publicKey, privateKey)` called with trimmed env values and early `{ sent: 0, failed: 0 }` return when subscription list is empty |
| Mixed push delivery success & failure | `sendLoanDuePush formats JSON payload and tallies sent and failed counts` | `sendNotification` receives `{ endpoint, keys: { p256dh, auth } }` and JSON `{ title, body, url }` payload; resolves `{ sent: 1, failed: 1 }` when one subscription resolves and one rejects |
| Money GraphQL runtime execution | `handleMoneyGraphQL executes query through response-cache and armor pipeline` | Executes `handleMoneyGraphQL(request, responseHeaders, anonPreResolvedAuth)` in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) against `graphql@17.1.0`, `graphql-yoga@6.1.1`, `@graphql-yoga/plugin-response-cache@4.1.1`, and `@escape.tech/graphql-armor-*` without DB access (`x-request-id` header and expected `UNAUTHORIZED` error / `__typename` payload) |
| Money GraphQL rejects HTTP `QUERY` | `GraphQL HTTP path: non-POST QUERY method → 405 Allow: POST` | Sends HTTP `QUERY` to `handleMoneyGraphQLHttp` in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts) and asserts `405` with `Allow: POST` before rate-limit, CSRF, or Yoga execution |

---

## Task 1 — Update `package.json` & pin `pnpm-lock.yaml` to pre-`2026-11-25` targets

- **Behavior:** Update the 14 target dependencies + `pnpm.overrides.graphql` + `pnpm.overrides["node-forge"]` in [package.json](../../../package.json) using a two-pass install: Pass 1 sets exact target versions (including `pnpm.overrides.graphql: "17.1.0"` and `pnpm.overrides["node-forge"]: "1.4.4"`) and runs `pnpm install` so `passkit-generator@3.7.0`'s transitive `node-forge` also upgrades from `1.4.0` to `1.4.4` without running ad-hoc `pnpm dedupe`; Pass 2 restores `^<target>` for the 11 caret-ranged entries + `pnpm.overrides.graphql` (`"^17.1.0"`) + `pnpm.overrides["node-forge"]` (`"^1.4.4"`) while keeping exact `"16.4.6"` for `next`, `eslint-config-next`, and `@next/swc-darwin-arm64`, then runs `pnpm install --lockfile-only` to pin `pnpm-lock.yaml` strictly to the audited pre-`2026-11-25` versions (zero bumps to the 9 excluded packages).
- **Failing test / repro check first:** Run baseline checks or inspect `node_modules/web-push/package.json` + `pnpm-lock.yaml` before and right after install (`pnpm typecheck` and `pnpm exec tsx --import ./scripts/test-env.mjs -e 'import("./lib/loans-push-server.ts")'` to capture the `web-push@4.0.0` ESM/type breakage before fixing it).
- **Files allowed:** [package.json](../../../package.json), [pnpm-lock.yaml](../../../pnpm-lock.yaml)
- **Done evidence:**
  - `git diff package.json` shows only the 14 target packages + `pnpm.overrides.graphql` + `pnpm.overrides["node-forge"]` updated with exact vs `^` range conventions preserved.
  - `git grep` on `pnpm-lock.yaml` confirms exact target versions (`next@16.4.6`, `eslint-config-next@16.4.6`, `@next/swc-darwin-arm64@16.4.6`, `@next/bundle-analyzer@16.4.6`, `tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5`, `graphql@17.1.0`, `graphql-yoga@6.1.1`, `@graphql-yoga/plugin-response-cache@4.1.1`, `@tanstack/react-query@5.108.4`, `node-forge@1.4.4` everywhere including under `passkit-generator@3.7.0` with zero `1.4.0` entries, `yahoo-finance2@4.0.6`, `dotenv@18.0.10`, `web-push@4.0.0`) and none of the 9 excluded packages changed.
  - Inspected `node_modules/web-push/package.json` and `node_modules/web-push/src/index.js` to confirm exact ESM export syntax and whether exported functions bind `this`.

## Task 2 — Write failing unit test suite `lib/loans-push-server.test.ts` (TDD Red)

- **Behavior:** Add dedicated unit tests covering real `web-push@4.0.0` ESM runtime execution under `tsx` (`generateVAPIDKeys()` and `generateRequestDetails(...)` with inline `vapidDetails` options so global module state stays clean and no network call runs) and all `sendLoanDuePush` branches (missing VAPID env, empty subscription list, mixed send success/failure with payload verification).
- **Failing test name first:** Cases 1–4 in `lib/loans-push-server.test.ts` listed in `## Planned tests` above.
- **Files allowed:** `lib/loans-push-server.test.ts`
- **Done evidence:** Running `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/loans-push-server.test.ts` fails before Task 3 production edits (failing on missing `LoanPushDeps` parameter / `web-push@4.0.0` import compatibility).

## Task 3 — Adapt `lib/loans-push-server.ts` cleanly to `web-push@4.0.0` ESM exports (TDD Green)

- **Behavior:** Update [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) to import cleanly via `import * as webpush from "web-push"` (or a typed `types/web-push.d.ts` declaration only if `src/index.js` exports default-only without matching `@types/web-push` named exports — zero `any` casts), wrap `defaultDeps` methods on the `webpush` namespace (`(subject, publicKey, privateKey) => webpush.setVapidDetails(subject, publicKey, privateKey)` and `(sub, payload, opts) => webpush.sendNotification(sub, payload, opts)`) unless `node_modules/web-push/src/index.js` explicitly binds all exported functions so `WebPushLib` class methods preserve `this` binding, and add optional `deps: LoanPushDeps = defaultDeps` so [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts) stays unchanged while tests run deterministically in the default `pnpm test` pool.
- **Failing test name first:** Satisfies Cases 1–4 in `lib/loans-push-server.test.ts`.
- **Files allowed:** [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) (and `types/web-push.d.ts` only if `node_modules/web-push/src/index.js` exports default-only without matching `@types/web-push` named exports)
- **Done evidence:** `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/loans-push-server.test.ts` passes all 4 cases (`4/4` pass), and `pnpm typecheck` passes with zero errors or `any` casts.

## Task 4 — Verify & harden GraphQL, Next.js bundling, Tailwind, React Query, Apple Wallet, Yahoo Finance, and dotenv

- **Behavior:** Add Cases 5–6 in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) (`handleMoneyGraphQL` runtime execution) and [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts) (HTTP `QUERY` → `405` `Allow: POST` check), then run targeted regression checks across every upgraded subsystem. If `next build` hits a CJS-in-ESM bundling issue on `app/api/cron/loan-reminders/route.ts` (`web-push@4.0.0` wraps CommonJS deps `asn1.js`, `http_ece`, `jws`, `https-proxy-agent`), add `"web-push"` alongside `"yahoo-finance2"` in `serverExternalPackages` in [next.config.ts](../../../next.config.ts); if any other upgraded package triggers a type, lint, config, or test failure, write a focused failing repro test first, then apply the minimal clean fix.
- **Failing test name first:** Cases 5–6 plus targeted runs of `lib/graphql/money-yoga.test.ts`, `lib/graphql/baby-yoga.test.ts`, `lib/api-http-transport.test.ts`, `lib/apple-wallet/config.test.ts`, `lib/apple-wallet/settings-loader.test.ts`, `lib/investment-yahoo.test.ts`, `lib/get-query-client.test.ts`, and `lib/package-unused-deps.test.ts`.
- **Files allowed:** [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts), [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts), [next.config.ts](../../../next.config.ts) (permitted `serverExternalPackages` fallback for `"web-push"` if `next build` requires it), and affected config/wrapper files only if a real compatibility error occurs (do not modify product logic or schemas unless broken by an upgraded dependency).
- **Done evidence:** Targeted unit tests (including Cases 5–6), `pnpm typecheck`, `pnpm lint`, and `pnpm build` exit `0`.

## Task 5 — Full verification suite & `06-test-log.md`

- **Behavior:** Execute the full agreed verification bar and record exact command outputs, pass/skip counts, and `E2E_STORAGE_STATE` / `DATABASE_URL` skip provenance.
- **Failing test name first:** Covers full regression suite across unit, module-mock, build, and Playwright E2E tests.
- **Files allowed:** `.my-docs/workflow/20261202-upgrade-libraries/06-test-log.md`
- **Done evidence:**
  - `pnpm typecheck` — exit 0
  - `pnpm lint` — exit 0
  - `pnpm test` — exit 0 (note `DATABASE_URL` RLS skip in `lib/graphql/money-yoga.test.ts` if unset)
  - `pnpm test:module-mocks` — exit 0
  - `pnpm build` — exit 0 (`next build` standalone output completes)
  - `pnpm test:e2e` — exit 0 (`baby-care.spec.ts` and `baby-home-option-b.spec.ts` pass; 7 auth-gated specs skipped cleanly if `E2E_STORAGE_STATE` is unset)

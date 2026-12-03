# Design

**Result:** done

**Design present** only when Result **`done`** (file alone / `pending` never pays) — [derive-next.md](file:///Users/ptquang86/.gemini/config/skills/my-dev-flow-v3/derive-next.md).

## Summary

Upgrade 14 packages in [package.json](../../../package.json) (plus `pnpm.overrides.graphql` and `pnpm.overrides["node-forge"]`) to audited versions published before `2026-11-25T13:22:35Z`, adapt [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) to `web-push@4.0.0` native ESM, and add `lib/loans-push-server.test.ts` (plus Money GraphQL runtime/HTTP `QUERY` checks). No product features, UI redesigns, or database schema changes are introduced.

### Target version matrix (14 packages + 2 overrides)

| Group | Package / field | Current | Target `package.json` | Target `pnpm-lock.yaml` | Primary reference |
|---|---|---|---|---|---|
| **Next.js toolchain** | `next` | `16.4.3` | `16.4.6` | `16.4.6` | [vercel/next.js releases](https://github.com/vercel/next.js/releases) |
| **Next.js toolchain** | `eslint-config-next` | `16.4.3` | `16.4.6` | `16.4.6` | [vercel/next.js releases](https://github.com/vercel/next.js/releases) |
| **Next.js toolchain** | `@next/swc-darwin-arm64` | `16.4.3` | `16.4.6` | `16.4.6` | [vercel/next.js releases](https://github.com/vercel/next.js/releases) |
| **Next.js toolchain** | `@next/bundle-analyzer` | `^16.4.3` | `^16.4.6` | `16.4.6` | [vercel/next.js releases](https://github.com/vercel/next.js/releases) |
| **Styling** | `tailwindcss` | `^4.3.3` | `^4.3.5` | `4.3.5` | [tailwindlabs/tailwindcss CHANGELOG](https://github.com/tailwindlabs/tailwindcss/blob/main/CHANGELOG.md) |
| **Styling** | `@tailwindcss/postcss` | `^4.3.3` | `^4.3.5` | `4.3.5` | [tailwindlabs/tailwindcss CHANGELOG](https://github.com/tailwindlabs/tailwindcss/blob/main/CHANGELOG.md) |
| **GraphQL stack** | `graphql` (+ `pnpm.overrides.graphql`) | `^17.0.2` | `^17.1.0` | `17.1.0` | [graphql-js v17.1.0](https://github.com/graphql/graphql-js/releases/tag/v17.1.0) |
| **GraphQL stack** | `graphql-yoga` | `^6.0.1` | `^6.1.1` | `6.1.1` | [graphql-yoga releases](https://github.com/graphql-hive/graphql-yoga/releases) |
| **GraphQL stack** | `@graphql-yoga/plugin-response-cache` | `^4.0.1` | `^4.1.1` | `4.1.1` | [graphql-yoga releases](https://github.com/graphql-hive/graphql-yoga/releases) |
| **Client data / SSR** | `@tanstack/react-query` | `^5.104.5` | `^5.108.4` | `5.108.4` | [TanStack/query releases](https://github.com/TanStack/query/releases) |
| **Security fix** | `node-forge` (+ `pnpm.overrides["node-forge"]`) | `^1.3.1` (`1.4.0` lock) | `^1.4.4` | `1.4.4` (also for `passkit-generator@3.7.0`) | [digitalbazaar/forge releases](https://github.com/digitalbazaar/forge/releases) |
| **Market data** | `yahoo-finance2` | `^4.0.5` | `^4.0.6` | `4.0.6` | [gadicc/yahoo-finance2 releases](https://github.com/gadicc/yahoo-finance2/releases) |
| **Env tooling** | `dotenv` | `^18.0.9` | `^18.0.10` | `18.0.10` | [motdotla/dotenv releases](https://github.com/motdotla/dotenv/releases) |
| **Web Push (major)** | `web-push` | `^3.6.7` | `^4.0.0` | `4.0.0` | [web-push-libs/web-push releases](https://github.com/web-push-libs/web-push/releases) |

**Explicitly excluded (< 1 week bake gate as of `2026-12-02`):** `@escape.tech/graphql-armor-max-aliases`, `@escape.tech/graphql-armor-max-depth`, `@escape.tech/graphql-armor-max-tokens`, `@graphql-tools/schema`, `@types/node`, `@types/react`, `@playwright/test`, `eslint`, and `postgres`.

## Option A — Batched lockfile pin + `web-push@4.0.0` ESM adapter with optional DI seam

### Explanation
Apply all 14 package updates + `pnpm.overrides.graphql` + `pnpm.overrides["node-forge"]` in one coordinated batch while strictly pinning `pnpm-lock.yaml` to the pre-`2026-11-25` target versions using a two-step resolution pass (`pnpm@10.5.2` does not have `--minimum-release-age`):

1. **Exact resolve pass:** Write exact target versions (no `^`) for all 14 packages, `pnpm.overrides.graphql` (`"17.1.0"`), and `pnpm.overrides["node-forge"]` (`"1.4.4"`, matching the existing `"joi": "17.13.7"` override for `passkit-generator` in [package.json](../../../package.json#L91-L96), [pnpm overrides docs](https://pnpm.io/package_json#pnpmoverrides)) into [package.json](../../../package.json) and run `pnpm install` so `pnpm-lock.yaml` resolves strictly to those exact audited versions — including upgrading `passkit-generator@3.7.0`'s transitive `node-forge` from `1.4.0` to `1.4.4` without running ad-hoc `pnpm dedupe`.
2. **Range restore pass:** Restore the `^` prefix on the 11 caret-ranged entries + `pnpm.overrides.graphql` (`"^17.1.0"`) + `pnpm.overrides["node-forge"]` (`"^1.4.4"`) (keeping `"16.4.6"` exact for `next`, `eslint-config-next`, and `@next/swc-darwin-arm64`), then run `pnpm install --lockfile-only` so `pnpm-lock.yaml` records the `^` specifiers without bumping any resolved package versions. Verify `git diff pnpm-lock.yaml` confirms none of the 9 excluded packages moved, `node-forge@1.4.4` replaced `node-forge@1.4.0` everywhere (zero `1.4.0` entries remain), and `passkit-generator@3.7.0` points to `node-forge: 1.4.4`.
3. **Web Push ESM adapter & bundling fallback:** Inspect `node_modules/web-push/package.json` and `node_modules/web-push/src/index.js` right after install. Update [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) to import cleanly from `web-push@4.0.0` using `import * as webpush from "web-push"` (matching `@types/web-push@3.6.4`; or adding a typed module declaration in `types/web-push.d.ts` only if `src/index.js` exports default-only — never `any` casts). Wrap `defaultDeps` methods on the `webpush` namespace (`(subject, publicKey, privateKey) => webpush.setVapidDetails(subject, publicKey, privateKey)` and `(sub, payload, opts) => webpush.sendNotification(sub, payload, opts)`) unless `src/index.js` explicitly binds all exported functions, so `WebPushLib` class methods never lose `this` binding. Because `web-push@4.0.0` is pure ESM wrapping CommonJS dependencies (`asn1.js`, `http_ece`, `jws`, `https-proxy-agent`), keep a permitted config fallback: if `next build` hits a CJS-in-ESM bundling error on [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts), add `"web-push"` alongside `"yahoo-finance2"` in `serverExternalPackages` in [next.config.ts](../../../next.config.ts).
4. **Testable seam without harness changes:** Give `sendLoanDuePush(reminder, deps?)` an optional `deps?: LoanPushDeps` parameter defaulting to the `this`-safe namespace-wrapped `defaultDeps` (`{ setVapidDetails: ..., sendNotification: ..., listSubscriptions: listPushSubscriptionsForUser }`). Add `lib/loans-push-server.test.ts` in the default `pnpm test` pool to exercise real `web-push@4.0.0` runtime execution under `tsx` (`generateVAPIDKeys()` + `generateRequestDetails(...)` with inline `vapidDetails` options so global module state stays clean and no network call runs) alongside `sendLoanDuePush` behavior with fake `deps`. Existing caller [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts) remains unchanged.

### Concrete examples

```ts
// lib/loans-push-server.ts (adapted for web-push@4.0.0 named ESM exports;
// fallback to typed default declaration in types/web-push.d.ts if src/index.js exports default-only)
import * as webpush from "web-push";
import { formatMinor } from "@/lib/format-money";
import type { DueReminderRow } from "@/lib/loans-services/reminders";
import { listPushSubscriptionsForUser } from "@/lib/loans-services/push";

export type LoanPushDeps = {
  setVapidDetails: typeof webpush.setVapidDetails;
  sendNotification: typeof webpush.sendNotification;
  listSubscriptions: typeof listPushSubscriptionsForUser;
};

const defaultDeps: LoanPushDeps = {
  // Wrap on the webpush namespace so WebPushLib ES class methods preserve `this`.
  setVapidDetails: (subject, publicKey, privateKey) =>
    webpush.setVapidDetails(subject, publicKey, privateKey),
  sendNotification: (subscription, payload, options) =>
    webpush.sendNotification(subscription, payload, options),
  listSubscriptions: listPushSubscriptionsForUser,
};

function ensureVapidConfigured(
  configureVapid: LoanPushDeps["setVapidDetails"],
): boolean {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return false;
  configureVapid(subject, publicKey, privateKey);
  return true;
}

export async function sendLoanDuePush(
  reminder: DueReminderRow,
  deps: LoanPushDeps = defaultDeps,
): Promise<{ sent: number; failed: number }> {
  if (!ensureVapidConfigured(deps.setVapidDetails)) {
    return { sent: 0, failed: 0 };
  }
  const subs = await deps.listSubscriptions(reminder.userSub);
  if (!subs.length) return { sent: 0, failed: 0 };
  // ... unchanged payload + Promise.all tally logic
}
```

### Pros
- **Verifies real `web-push@4.0.0` ESM runtime execution:** `lib/loans-push-server.test.ts` imports both `"web-push"` and `@/lib/loans-push-server` directly under `tsx` without `mock.module` shadowing, executing `generateVAPIDKeys()` and `generateRequestDetails(...)` against the real ESM library.
- **Zero shared test-harness churn:** Leaves [scripts/run-unit-tests.mjs](../../../scripts/run-unit-tests.mjs) and `package.json` `test:module-mocks` untouched.
- **Deterministic 1-week bake gate:** Guaranteeing exact lockfile pins avoids accidental post-`2026-11-25` patch pulls while preserving the repo's `package.json` range convention.
- **Zero breaking change to callers:** [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts) continues calling `sendLoanDuePush(row)`.

### Cons
- **Optional test parameter on production helper:** Adds `deps: LoanPushDeps = defaultDeps` to `sendLoanDuePush` (mitigated by keeping it optional and strictly typed).
- **Two-pass lockfile install:** Requires careful diff audit of `pnpm-lock.yaml` after restoring `^` specifiers to confirm resolved versions stayed exact.

---

## Option B — Wave-by-wave `pnpm up` + `node:test` `mock.module` harness

### Explanation
Upgrade dependencies in three separate waves (Next/Tailwind/React Query -> GraphQL stack -> `web-push` + utilities). Keep `sendLoanDuePush(reminder)` single-argument in [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) (editing only its `web-push` import), and place `lib/loans-push-server.test.ts` in `MODULE_MOCK_FILES` in [scripts/run-unit-tests.mjs](../../../scripts/run-unit-tests.mjs) and `test:module-mocks` in [package.json](../../../package.json) using `--experimental-test-module-mocks` and `mock.module("web-push", ...)`.

### Concrete examples

```ts
// lib/loans-push-server.test.ts (requires --experimental-test-module-mocks)
import { before, describe, it, mock } from "node:test";

before(async () => {
  mock.module("web-push", {
    namedExports: {
      setVapidDetails: () => {},
      sendNotification: async () => ({ statusCode: 201, body: "", headers: {} }),
    },
  });
  mock.module("@/lib/loans-services/push", {
    namedExports: { listPushSubscriptionsForUser: async () => [] },
  });
});
```

### Pros
- **Unchanged 1-arg signature:** `sendLoanDuePush(reminder)` keeps its single-parameter signature.
- **Consistent with existing route-mock suites:** Matches the pattern used in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts).

### Cons
- **Masks real `web-push` ESM loading in that suite:** `mock.module("web-push", ...)` replaces the real ESM module before `@/lib/loans-push-server` loads, requiring a separate unmocked test file just to verify `web-push@4.0.0` loads under `tsx`.
- **Modifies shared test runners:** Forces edits to [scripts/run-unit-tests.mjs](../../../scripts/run-unit-tests.mjs) and [package.json](../../../package.json) `test:module-mocks`.
- **Higher lockfile churn:** Staggered `pnpm up` runs re-resolve peers multiple times and can pull post-`2026-11-25` releases via `^` ranges unless pinned per package.

---

## Recommendation

Choose **Option A**. It satisfies every requirement with the smallest blast radius:
1. `lib/loans-push-server.test.ts` runs in the standard `pnpm test` pool without modifying shared test harness scripts.
2. Importing `@/lib/loans-push-server` and `"web-push"` directly in `lib/loans-push-server.test.ts` exercises real `web-push@4.0.0` ESM execution (`generateVAPIDKeys()` and `generateRequestDetails(...)`) and `this`-safe namespace wrappers under `tsx`, while `deps` tests `sendLoanDuePush` cleanly without DB or network access.
3. The two-pass lockfile pin (with `pnpm.overrides.graphql` and `pnpm.overrides["node-forge"]`) resolves all GraphQL, Next.js, and `passkit-generator` / `node-forge` peer graphs together while guaranteeing every resolved version predates `2026-11-25T13:22:35Z`.

## API, UI, and regression surfaces to verify

- **Loan reminders cron API (`POST /api/cron/loan-reminders`):** [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts) calls `sendLoanDuePush(row)` and returns `{ dueCount, installmentsMarked, pushSent, pushFailed }`. Contract and status codes (`200`, `401`, `503`) remain unchanged. If `next build` hits a CJS-in-ESM bundling issue on `web-push@4.0.0`'s CommonJS dependencies (`asn1.js`, `http_ece`, `jws`, `https-proxy-agent`), add `"web-push"` alongside `"yahoo-finance2"` in `serverExternalPackages` in [next.config.ts](../../../next.config.ts).
- **GraphQL HTTP APIs (`POST /api/graphql`, `/api/graphql/baby`, legacy aliases):** [lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts) and [lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts) reject non-`POST` requests with `405`, so `graphql-yoga@6.1.0`'s new HTTP `QUERY` method does not bypass `POST`-only CSRF/auth guards. [lib/graphql/money-yoga.ts](../../../lib/graphql/money-yoga.ts) and [lib/graphql/baby-yoga.ts](../../../lib/graphql/baby-yoga.ts) continue using `@graphql-tools/schema` + `yoga.getEnveloped({})` under `pnpm.overrides.graphql: "^17.1.0"` (single ESM instance) and `@escape.tech/graphql-armor-max-tokens` (`Parser` subclass unaffected by `graphql@17.1.0`'s `maxLexicalTokens` rename). Add runtime execution coverage for `handleMoneyGraphQL` in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) and a `QUERY` → `405` (`Allow: POST`) check on `handleMoneyGraphQLHttp` in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts).
- **Route handler auto-compression (`next@16.4.6`):** Next.js `16.4.6` (`#101280`) auto-compresses uncompressed Route Handler responses; verify API responses and streaming/download endpoints build and pass smoke/unit tests cleanly (`pnpm build` + `pnpm test` + `pnpm test:module-mocks`).
- **Yahoo Finance API client:** [lib/investment-yahoo.ts](../../../lib/investment-yahoo.ts) dynamically imports `yahoo-finance2@4.0.6` (`serverExternalPackages` in [next.config.ts](../../../next.config.ts)); verify `typecheck`, `lib/investment-yahoo.test.ts`, and `next build`.
- **UI & styling (`tailwindcss@4.3.5`, `@tailwindcss/postcss@4.3.5`, `@tanstack/react-query@5.108.4`, `next@16.4.6`):** [app/globals.css](../../../app/globals.css) (`color-mix(in oklab, ...)` semantic tokens) and [lib/get-query-client.ts](../../../lib/get-query-client.ts) (`HydrationBoundary` SSR) keep identical visual styling, light/dark token contrast, and client query behavior; verified via `pnpm build`, `lib/get-query-client.test.ts`, and `pnpm test:e2e` (`baby-care.spec.ts`, `baby-home-option-b.spec.ts`).
- **Apple Wallet RSA/cert helpers (`node-forge@1.4.4`):** Verify [lib/apple-wallet/config.test.ts](../../../lib/apple-wallet/config.test.ts) and [lib/apple-wallet/settings-loader.test.ts](../../../lib/apple-wallet/settings-loader.test.ts) pass and `pnpm.overrides["node-forge"]: "^1.4.4"` forces `pnpm-lock.yaml` to resolve `node-forge` solely to `1.4.4` (covering both `devDependencies` and `passkit-generator@3.7.0`, eliminating `CVE-2026-140099` / `GHSA-w73w-hhm4-q25p`).

## Verification plan

Run the full agreed suite after implementation:
1. `pnpm typecheck` (`tsc.js --noEmit` with TypeScript 7)
2. `pnpm lint` (`eslint@10.13.0` + `eslint-config-next@16.4.6`)
3. `pnpm test` (default unit pool + 5 module-mock files; expects DB RLS test skip in `lib/graphql/money-yoga.test.ts` if `DATABASE_URL` is unset)
4. `pnpm test:module-mocks`
5. `pnpm build` (`next build` standalone production bundle)
6. `pnpm test:e2e` (runs `baby-care.spec.ts` and `baby-home-option-b.spec.ts`; accepts repo-standard skips on the 7 auth-gated specs when `E2E_STORAGE_STATE` is unset)

## Proposed Has (parent or labeled solo applies to card)

Stage records proposed values only — parent after Parent-relay **or** labeled solo (acting as orchestrator) writes card Has via Always §4 ([lenses.md](file:///Users/ptquang86/.gemini/config/skills/my-dev-flow-v3/lenses.md) · [solo-entry.md](file:///Users/ptquang86/.gemini/config/skills/my-dev-flow-v3/solo-entry.md) · [hitl.md](file:///Users/ptquang86/.gemini/config/skills/my-dev-flow-v3/hitl.md)).

## Has API / DB (proposed)

- **Proposed card Has:** `proposed Has: UI=yes API=yes DB=no auth/PII/schema=no`
- **Rationale:**
  - `Has UI=yes`: `next`, `tailwindcss`, `@tailwindcss/postcss`, and `@tanstack/react-query` govern UI rendering, CSS tokens, and SSR hydration.
  - `Has API=yes`: `web-push`, `graphql`, `graphql-yoga`, `@graphql-yoga/plugin-response-cache`, `yahoo-finance2`, and `next@16.4.6` touch `/api/cron/loan-reminders`, `/api/graphql*`, and Route Handler compression.
  - `Has DB=no`: Narrowed from `yes` to `no` (resolution, not a flip toward `yes`, so no Gate B settle gen bump) because `drizzle-orm`, `drizzle-kit`, `postgres`, migrations, and SQL queries are untouched (`drizzle.config.ts` only loads `dotenv/config`).
  - `Has auth/PII/schema=no`: No auth, session, PII, or schema changes are in scope.

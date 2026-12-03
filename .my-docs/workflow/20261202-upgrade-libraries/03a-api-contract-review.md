# API contract review

**Result:** clean

## Summary

Re-verified [03-design.md](./03-design.md) and [04-tasks.md](./04-tasks.md) after `design-update`. All HTTP and GraphQL API contracts affected by the 14 package upgrades remain compatible with zero Critical or Major defects, and all three Minor hardening items from the prior pass are incorporated.

## Verified API & runtime surfaces

- **Loan reminders cron API (`POST /api/cron/loan-reminders` → `web-push@4.0.0`):**
  - [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts) continues calling `sendLoanDuePush(row)` with one argument and preserves `{ dueCount, installmentsMarked, pushSent, pushFailed }` (`200`) alongside `401` and `503` responses.
  - [03-design.md](./03-design.md#L39-L88) and [04-tasks.md](./04-tasks.md#L28-L42) adapt [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) to `web-push@4.0.0` (`2026-11-06`, native ESM `"type": "module"` + `WebPushLib` ES class syntax) using `import * as webpush from "web-push"` and namespace-wrapped `defaultDeps` methods (`(subject, publicKey, privateKey) => webpush.setVapidDetails(...)` and `(subscription, payload, options) => webpush.sendNotification(...)`) to preserve `this` binding, while inspecting `node_modules/web-push/src/index.js` right after install (if `src/index.js` exports `default` only without named exports, switch to `import webpush from "web-push"` with the typed `types/web-push.d.ts` declaration covered by `tsconfig.json` `**/*.ts` — zero `any` casts).
  - Case 1 in [04-tasks.md](./04-tasks.md#L11) exercises real `web-push@4.0.0` runtime execution under `tsx` via `generateVAPIDKeys()` and `generateRequestDetails(...)` with inline `vapidDetails` options.
- **GraphQL HTTP & execution (`POST /api/graphql`, `/api/graphql/baby`, legacy aliases):**
  - All 5 route files under [app/api/graphql/](../../../app/api/graphql/route.ts) export `POST` only; [lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts#L26-L31) and [lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts#L22-L27) reject `request.method !== "POST"` with `405` (`Allow: POST`) before auth, CSRF (`assertSessionMutationCsrf`), rate limiting, or Yoga execution, blocking `graphql-yoga@6.1.0`/`6.1.1` HTTP `QUERY` requests from bypassing `POST`-only guards.
  - `pnpm.overrides.graphql: "^17.1.0"` maintains a single ESM `graphql@17.1.0` instance across `makeExecutableSchema`, `yoga.getEnveloped({})`, `@graphql-tools/schema`, and `@escape.tech/graphql-armor-*` (`MaxTokensParserWLexer` does not pass `graphql`'s renamed `maxLexicalTokens` option).
  - Cases 5–6 in [04-tasks.md](./04-tasks.md#L15-L16) directly cover `handleMoneyGraphQL` runtime execution (without DB access) in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) and HTTP `QUERY` → `405` (`Allow: POST`) in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts).
- **Next.js `16.4.6` Route Handler auto-compression & bundling:**
  - Verified [lib/apple-wallet/http.ts](../../../lib/apple-wallet/http.ts), [lib/apple-wallet/webservice.ts](../../../lib/apple-wallet/webservice.ts), [lib/money-export.ts](../../../lib/money-export.ts), [lib/export-csv.ts](../../../lib/export-csv.ts), and [lib/export-zip.ts](../../../lib/export-zip.ts) do not set `Content-Encoding` or hardcode response `Content-Length` headers that could conflict with Next.js `16.4.6` (`#101280`) Route Handler auto-compression.
  - [04-tasks.md](./04-tasks.md#L46-L48) keeps the permitted `serverExternalPackages` fallback (`"web-push"` alongside `"yahoo-finance2"`) in [next.config.ts](../../../next.config.ts) if `next build` hits a CJS-in-ESM bundling issue on `web-push@4.0.0`'s CommonJS dependencies (`asn1.js`, `http_ece`, `jws`, `https-proxy-agent`).
- **Yahoo Finance & Apple Wallet signing dependencies:**
  - [lib/investment-yahoo.ts](../../../lib/investment-yahoo.ts) preserves `quote()`/`chart()` usage under `yahoo-finance2@4.0.6` (`serverExternalPackages`).
  - `pnpm.overrides["node-forge"]: "^1.4.4"` updates `passkit-generator@3.7.0`'s transitive `node-forge` from `1.4.0` to `1.4.4` (`CVE-2026-140099` / `GHSA-w73w-hhm4-q25p`).

## Findings

### Critical / Major
- None.

### Minor
- **Default-only import syntax reminder if `web-push@4.0.0` omits named exports:** If inspecting `node_modules/web-push/src/index.js` after install shows a `default` export only (without named exports), [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) should use `import webpush from "web-push"` alongside the typed `types/web-push.d.ts` declaration already permitted by [03-design.md](./03-design.md#L39) and [04-tasks.md](./04-tasks.md#L39-L41), because native ESM `import * as webpush` would otherwise expose `{ default }` rather than `webpush.setVapidDetails`.

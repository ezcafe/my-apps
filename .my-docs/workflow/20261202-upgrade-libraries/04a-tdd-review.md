# TDD plan review

**Result:** clean

## Summary

Reviewed all 6 planned test cases in [04-tasks.md](./04-tasks.md) against [03-design.md](./03-design.md), [03a-api-contract-review.md](./03a-api-contract-review.md), and the live codebase. Test coverage, Red→Green ordering, isolation (no DB or network dependencies), and verification commands are complete and ready for Gate B.

## Case-by-case verification

| # | Planned test case | File | Verdict | Notes |
|---|---|---|---|---|
| 1 | `loads web-push@4.0.0 ESM exports, exercises VAPID/request generation, and imports sendLoanDuePush cleanly` | `lib/loans-push-server.test.ts` | **OK** | Runs in default `pnpm test` pool under `tsx` with real `web-push@4.0.0` (no `mock.module`). Uses inline `vapidDetails` in `generateRequestDetails(...)` so global module VAPID state stays untouched and no network request runs. |
| 2 | `sendLoanDuePush returns zeros without fetching subscriptions when VAPID env vars are missing` | `lib/loans-push-server.test.ts` | **OK** | Verifies `ensureVapidConfigured()` returns `{ sent: 0, failed: 0 }` before `setVapidDetails` or `listSubscriptions`. Ensure `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` are saved and restored in `try`/`finally` (or `afterEach`), and also cover whitespace-only env values. |
| 3 | `sendLoanDuePush configures VAPID and returns zeros when user has no subscriptions` | `lib/loans-push-server.test.ts` | **OK** | Verifies trimmed env values pass to `setVapidDetails(subject, publicKey, privateKey)` and empty subscription list returns `{ sent: 0, failed: 0 }` without calling `sendNotification`. |
| 4 | `sendLoanDuePush formats JSON payload and tallies sent and failed counts` | `lib/loans-push-server.test.ts` | **OK** | Verifies `{ endpoint, keys: { p256dh, auth } }` mapping, `{ title, body, url }` JSON payload via `formatMinor`, and `{ sent: 1, failed: 1 }` tally on mixed resolve/reject. |
| 5 | `handleMoneyGraphQL executes query through response-cache and armor pipeline` | [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) | **OK** | Matches `handleMoneyGraphQL(request, responseHeaders, preResolvedAuth)` in [lib/graphql/money-yoga.ts](../../../lib/graphql/money-yoga.ts#L179-L192) and [lib/graphql/context.ts](../../../lib/graphql/context.ts#L30-L80): passing a non-null anonymous `ResolvedRequestAuth` object skips `resolveRequestAuth()` and DB access while exercising `graphql@17.1.0`, `graphql-yoga@6.1.1`, `@graphql-yoga/plugin-response-cache@4.1.1`, and `@escape.tech/graphql-armor-*`. |
| 6 | `GraphQL HTTP path: non-POST QUERY method → 405 Allow: POST` | [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts) | **OK** | Matches `handleMoneyGraphQLHttp` in [lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts#L22-L31), asserting `405` and `Allow: POST` before rate-limit, CSRF, or Yoga execution. |

## Non-blocking implementation reminders

- **Env cleanup in `lib/loans-push-server.test.ts`:** Restore `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in `afterEach` / `finally` so env changes in Cases 2–4 do not leak between tests.
- **`web-push@4.0.0` export shape check (Task 1 → Task 3):** Inspect `node_modules/web-push/src/index.js` right after Task 1 install to confirm whether `web-push@4.0.0` provides named exports or `default` only, and align the Case 1 import + `lib/loans-push-server.ts` (`types/web-push.d.ts` only if needed) accordingly without `any` casts.
- **Regression suite coverage:** Existing tests in `lib/graphql/baby-yoga.test.ts`, `lib/apple-wallet/config.test.ts`, `lib/apple-wallet/settings-loader.test.ts`, `lib/investment-yahoo.test.ts`, `lib/get-query-client.test.ts`, and `lib/package-unused-deps.test.ts` plus Task 5 (`typecheck`, `lint`, `test`, `test:module-mocks`, `build`, `test:e2e`) cover the remaining upgraded packages.

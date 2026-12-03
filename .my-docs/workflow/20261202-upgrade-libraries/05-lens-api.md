# Lens

**Lens:** api  
**Result:** clean

## API checklist

| Check | Status | Notes |
|---|---|---|
| Typed input and output; create-input vs full entity | Pass | `LoanPushDeps` and `sendLoanDuePush(reminder: DueReminderRow, deps?: LoanPushDeps)` in [lib/loans-push-server.ts](../../../lib/loans-push-server.ts#L6-L35) are strictly typed with zero `any` casts, matching `@types/web-push@3.6.4` and `web-push@4.0.0` named ESM exports. Existing GraphQL schemas/types under `graphql@17.1.0` remain unchanged. |
| One stable error shape; correct status codes | Pass | `POST /api/cron/loan-reminders` preserves `200`, `401`, and `503` (`{ error, code: "db_unavailable" }`). GraphQL HTTP handlers ([lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts#L26-L31), [lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts#L22-L27)) preserve `405` (`Allow: POST`), `403` (`code: "forbidden"`), `429` (`code: "rate_limited"`), and `200` GraphQL JSON with `extensions.{ code, requestId }`. |
| Validate at system edges only | Pass | HTTP method (`POST`), auth (`resolveRequestAuth`), CSRF (`assertSessionMutationCsrf`), and rate limiting (`enforceRateLimit`) run once at the HTTP edge before `handleMoneyGraphQL` / `handleBabyGraphQL` receives `preResolvedAuth`. |
| Lists paginated; filters via query params; PATCH for partial updates | N/A | No new list, filter, or resource mutation endpoints introduced in this dependency upgrade batch. |
| Additive fields; no silent breaking changes | Pass | `deps: LoanPushDeps = defaultDeps` on `sendLoanDuePush` is optional and backwards compatible (`app/api/cron/loan-reminders/route.ts` remains a 1-arg caller). All 5 `app/api/graphql/**/route.ts` endpoints remain `POST`-only. |
| Naming consistent with the repo | Pass | `LoanPushDeps`, `sendLoanDuePush`, and [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts) follow existing `lib/loans-*` naming conventions. |
| Mutating endpoints: idempotent or documented unsafe-to-retry | Pass | `405` (`Allow: POST`) blocks `graphql-yoga@6.1.1`'s HTTP `QUERY` method before auth/CSRF, keeping all GraphQL operations on `POST`-only CSRF-guarded paths; `POST /api/cron/loan-reminders` semantics are unchanged. |
| Contract in `03-design.md` matches what the code exposes | Pass | All 14 package versions + 2 `pnpm.overrides` (`graphql`, `node-forge`), `web-push@4.0.0` ESM adapter + optional DI seam, and GraphQL `handleMoneyGraphQL` + `QUERY` → `405` tests match [03-design.md](./03-design.md). Unneeded fallbacks (`serverExternalPackages` for `web-push`, `types/web-push.d.ts`) were cleanly omitted. |
| Do not leak internals in errors | Pass | `maskedErrors: process.env.NODE_ENV === "production"` stays enabled on both Money and Baby Yoga instances; `sendLoanDuePush` catches per-subscription failures into `{ sent, failed }` without exposing push service errors in `/api/cron/loan-reminders` responses. |

## Findings

- **Critical / Major:** None.
- **Minor (non-blocking):**
  - `handleBabyGraphQLHttp` ([lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts#L22-L27)) shares the exact `request.method !== "POST"` → `405` (`Allow: POST`) guard by inspection, while [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts#L89-L109) exercises `QUERY` → `405` specifically on `handleMoneyGraphQLHttp`.

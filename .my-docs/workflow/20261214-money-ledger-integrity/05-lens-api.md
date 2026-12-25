**Result:** clean

### Summary
No Critical or Major API contract regressions found across the scoped GraphQL schema/resolvers, idempotency hashing, HTTP routes, or Zod validators.

### Verification by Area

- **GraphQL typed inputs, scalars, and error mapping (`lib/graphql/money-typeDefs.ts`, `lib/graphql/money-resolvers.ts`)**
  - **Typed inputs**: `MoneyAccountCreateInput` omits `currency` (preserving the single-workspace-currency invariant), `MoneyAccountUpdateInput` adds `expectedBalanceMinor: BigInt` for optimistic balance checks, and `MoneyTransactionCreateInput` / `MoneyTransactionUpdateInput` expose `clientRequestId` and `excludeFromAnalyticsAndBudget`.
  - **Scalar & error stability**: `moneyBigInt` (`parseMoneyBigInt` / `parseMoneyBigIntLiteral`) enforces `checkedMinor(value)` and throws `MoneyServiceError("BAD_REQUEST", "INVALID_MINOR")`. All resolvers delegate errors through `mapServiceError` -> `mapGqlServiceError`, keeping a consistent `GraphQLError` `extensions.code` shape without leaking internal details.

- **GraphQL create idempotency (`lib/money-create-request.ts`, `05-review-log.md` Closure #5)**
  - `hashMoneyCreateRequest` normalizes UUID casing (`accountId`, `toAccountId`, `categoryId`, `merchantId`), ISO timestamps (`occurredAt`), sorted deduplicated `tagIds`/`tagNames`, and `recurrence`.
  - `transactionBaseSchema` defaults `excludeFromAnalyticsAndBudget` to `false` before `hashMoneyCreateRequest` runs; `05-review-log.md` confirms the fixture test for omitted vs `false` returns the same transaction with a single set of recurrence/tag effects, while `true` returns `REQUEST_CHANGED`.
  - `findMoneyCreateRequest` and `saveMoneyCreateRequest` scope records by `(workspaceId, userSub, clientRequestId)`.

- **HTTP statement import commit (`app/api/investment/import/commit/route.ts`, `lib/validators/investment.ts`)**
  - **Edge validation & provider source ID**: `readJsonBoundedWithRaw`, `investmentImportCommitBodySchema.safeParse(json)` (`.strict()`, `statementSourceSchema` requiring non-empty `brokerOrPlatform` and `accountNumber`, max 10,000 rows), and `prepareInvestmentCommitInput(parsed.data, browser)` all execute before `beginIdempotencyRequest`, preventing invalid payloads from inserting `http_idempotency` rows.
  - **Idempotency & response stability**: Browser sessions (`ctx.auth?.method === "session"`) require `Idempotency-Key`. `lockActiveIdempotencyClaim` and `completeIdempotencyClaim` run inside `withMoneyLedger(ctx.workspaceId, ...)` and store `{ data: result }` (counts only); expired claims abort and return `409` (`idempotency_in_progress`), and errors call `abortIdempotencyClaim` and return `moneyServiceErrorResponse` or `clientSafeErrorMessage`.

- **HTTP workspace currency & authenticated scoping (`app/api/workspace/currency/route.ts`, `lib/graphql/money-resolvers.ts`, `05-review-log.md` Closure #1 & #2)**
  - `PATCH /api/workspace/currency` enforces `auth()`, rate limiting, `assertSameOriginStrict`, and `readJsonBounded`, returning `{ data: ... }` or `moneyServiceErrorResponse`.
  - `moneyMutations` applies `withMutationGuard` (`requireWriteScope`, `requireMoneyWorkspace`) and `withWorkspaceRlsHandler` (`runInWorkspace`); `moneyWorkspaceCurrency` additionally rejects `api_key` callers whose `ctx.workspaceId` does not match `args.workspaceId.toLowerCase()` with `FORBIDDEN`.
  - `05-review-log.md` confirms the 35 PG checks and browser acceptance, including legacy currency confirmation and account creation activity guards.

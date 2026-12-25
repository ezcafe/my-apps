# Code review

## Adversarial
**Result:** clean

### Findings

1. **[P1] `lib/money-services/accounts.ts` (`createMoneyAccount`) — `defaultCurrency ?? "USD"` fallback breaks single-currency invariant on legacy workspaces**
   - **Verified behavior**: `createMoneyAccount` reads `defaultCurrency` from `scope.workspaces.get(ctx.workspaceId.toLowerCase())!` and inserts `currency: defaultCurrency ?? "USD"`.
   - **Impact**: If a legacy workspace has `defaultCurrency = null` and already holds funded accounts in another currency (for example, `"VND"`), creating a new account silently creates a `"USD"` account. That introduces mixed currencies into the workspace, blocking `patchWorkspaceCurrency` (`MIXED_CURRENCY`) and breaking single-currency ledger operations.
   - **Small fix scope**: When `defaultCurrency` is `null`, infer the currency from existing `money_account` rows in the workspace (failing with `MIXED_CURRENCY` if they disagree), or require `workspace.defaultCurrency` to be set before creating accounts instead of defaulting to `"USD"`.

2. **[P1] `lib/money-services/workspace-money.ts` (`patchWorkspaceCurrency`) — activity check ignores investment instruments and open positions**
   - **Verified behavior**: `patchWorkspaceCurrency` determines `activity.active` from `money_account` (`balance_minor`, `opening_balance_minor`), `money_transaction`, and `money_balance_adjustment`, then updates `workspace.defaultCurrency` and `money_account.currency`.
   - **Impact**: A workspace with `investment_instrument` rows or open `investment_trade_journal` positions (for example, from `commitInvestmentStatement` importing only open positions into a zero-balance account) has `activity.active = false`. `patchWorkspaceCurrency` can then mutate `workspace.defaultCurrency` and `money_account.currency` while leaving `investment_instrument.currency` in the old currency.
   - **Small fix scope**: Include `EXISTS (SELECT 1 FROM investment_instrument WHERE workspace_id = ${workspaceId})` and `EXISTS (SELECT 1 FROM investment_trade_journal WHERE workspace_id = ${workspaceId})` in the `active` predicate in `patchWorkspaceCurrency`.

3. **[P2] `db/migrations/0057_money_ledger_integrity.sql` (`money_balance_adjustment`) — `ON DELETE RESTRICT` alongside `ON DELETE CASCADE` from `workspace`**
   - **Verified schema**: `money_balance_adjustment` defines `workspace_id uuid NOT NULL REFERENCES workspace (id) ON DELETE CASCADE` and `CONSTRAINT money_balance_adjustment_account_fk FOREIGN KEY (workspace_id, account_id) REFERENCES money_account (workspace_id, id) ON DELETE RESTRICT`.
   - **Hypothesis**: Because `money_account` belongs to a workspace (and `workspace` deletion cascades), if PostgreSQL deletes `money_account` rows before `money_balance_adjustment` rows during a `DELETE FROM workspace`, `ON DELETE RESTRICT` on `money_balance_adjustment_account_fk` will reject the cascade with foreign key error `23503` (not tested against live DB in this review).
   - **Small fix scope**: Verify `DELETE FROM workspace` with existing `money_balance_adjustment` rows, or use `ON DELETE CASCADE` on `money_balance_adjustment_account_fk` (or ensure explicit child cleanup before `money_account` deletion).

4. **[P2] `lib/money-ledger.ts` (`withMoneyLedger` / `inWorkspace`) — RLS workspace config not restored in `finally`**
   - **Verified behavior**: `inWorkspace` calls `switchWorkspace(target.id)`, awaits `operation(target)`, and then calls `restoreWorkspaceRlsConfig(before)` without a `try/finally` block.
   - **Impact**: If an error propagates out of the outer `withMoneyLedger`, the transaction/savepoint rolls back the `set_config(..., true)` change. However, if a caller inside a multi-workspace `withMoneyLedger` catches an error thrown by a nested `inWorkspace` or nested `withMoneyLedger` call, `app_current_workspace_id()` remains set to `target.id` instead of `before`.
   - **Small fix scope**: Wrap `operation(target)` in `try { ... } finally { await restoreWorkspaceRlsConfig(before); }`.

5. **[P2] `lib/money-create-request.ts` (`hashMoneyCreateRequest`) — `excludeFromAnalyticsAndBudget` normalization mismatch**
   - **Verified behavior**: `hashMoneyCreateRequest` passes `excludeFromAnalyticsAndBudget: input.excludeFromAnalyticsAndBudget` directly to `JSON.stringify(...)`.
   - **Impact**: `JSON.stringify` omits keys whose value is `undefined` while serializing `false`. A retried `createMoneyTransaction` request with the same `clientRequestId` that omits `excludeFromAnalyticsAndBudget` on the first call and sends `false` on retry (or vice versa) produces a different `requestHash` and fails with `CONFLICT` (`REQUEST_CHANGED`).
   - **Small fix scope**: Normalize with `excludeFromAnalyticsAndBudget: input.excludeFromAnalyticsAndBudget ?? false`.

### Checks Summary (Verified Clean in Scope)
- **cTrader `commitInvestmentStatement` & `import/commit/route.ts`**: Server-side re-parse (`prepareInvestmentCommitInput`), `sourceHash` validation, `Idempotency-Key` requirement for browser sessions, `lockActiveIdempotencyClaim` inside `withMoneyLedger`, and `investment_statement_source` deduplication hold as written.
- **Legacy migration (`0057_money_ledger_integrity.sql`)**: Nullable `opening_balance_minor`, `transfer_direction`, and `balance_applied` (`IS DISTINCT FROM false`) preserve legacy rows, and `money_validate_ledger_shape()` permits non-shape updates on legacy rows.

### Fix-review response

1. **Fixed account creation before legacy currency confirmation.** The original create call returned a funded USD account in a workspace with an archived VND balance and no default. Account creation now checks the same Money activity predicate as currency confirmation under the workspace lock. A funded account in a different currency blocks the USD fallback. Empty system accounts can still be seeded and relabeled at confirmation. A fresh or funded USD workspace can still create USD accounts and confirm USD. The user can confirm VND without changing the archived amount before creating a VND account.
2. **Kept open positions and instrument prices in their own currency.** The cTrader fixture imports an open USD position with a USD 1 commission into an empty account. The account can switch to VND with no Money posting. Closing at a USD 10 price gain and an explicit rate of 2 then posts exactly 18 VND once. The USD position and independent empty EUR instrument retain their price currencies. The realized posting locks further changes under D01.
3. **Verified the workspace cascade.** PostgreSQL 18 at migration 0057 deletes a workspace with both an adjustment and a transaction. The two foreign keys still restrict deletion of individual accounts with history. The direct workspace cascade and the existing ordered reset can both preserve their intended behavior with the current foreign keys.
4. **Verified the current cross-workspace error paths.** Loans, clone, and statement import let failures reach the enclosing ledger transaction or savepoint before their caller handles them. The fixture confirms a propagated application failure keeps the original error, and a propagated SQL failure keeps SQLSTATE 22012. The request workspace is usable again in both cases. A hypothetical caller that catches and continues inside a live switched ledger scope would need separate handling. No current production caller follows that path.
5. **Verified equivalent GraphQL retries.** The create service hashes the parsed input. The Zod create schema supplies `false` when the field is omitted. The fixture sends one request without the flag and one with `false` for the same ID and gets the same transaction with only one set of recurrence and tag effects. Explicit `true` still returns `REQUEST_CHANGED`.

## Quality
**Result:** clean

### Adversarial recheck
Result: clean

### Closure Validation
- **#1 (`lib/money-services/accounts.ts`, `createMoneyAccount`)**: Closed. Under the `withMoneyLedger` workspace lock, when `defaultCurrency === null`, `createMoneyAccount` checks `moneyAccountHasActivity` for any existing account with `currency <> "USD"` and throws `MoneyServiceError("CONFLICT", "MIXED_CURRENCY")`. Empty system accounts remain unblocked so they can be relabeled on currency confirmation, while funded/active accounts in another currency prevent mixed-currency creation.
- **#2 (`lib/money-services/workspace-money.ts`, `patchWorkspaceCurrency`)**: Closed. Instrument and open-position currencies are intentionally independent of the Money ledger's single currency; only Money accounts with `moneyAccountHasActivity`, `money_transaction`, or `money_balance_adjustment` lock or conflict with `patchWorkspaceCurrency`. The reproduced cTrader fixture confirms switching an empty account to `VND` with an open `USD` position and closing at an explicit FX rate posts `VND` once and locks further currency changes.
- **#3 (`db/migrations/0057_money_ledger_integrity.sql`, `money_balance_adjustment`)**: Closed. PostgreSQL 18 at migration 0057 was verified to cascade `DELETE FROM workspace` with both an adjustment and a transaction while keeping `ON DELETE RESTRICT` for individual account deletions with history.
- **#4 (`lib/money-ledger.ts`, `withMoneyLedger` / `inWorkspace`)**: Closed for current callers. All current cross-workspace callers (loans, clone, statement import) let failures propagate out of the enclosing transaction/savepoint, which rolls back `set_config(..., true)` and preserves both application errors and SQLSTATEs (such as `22012`) without masking them with `25P02`.
- **#5 (`lib/money-create-request.ts`, `hashMoneyCreateRequest` & `lib/validators/money.ts`, `transactionBaseSchema`)**: Closed. `transactionBaseSchema` defaults `excludeFromAnalyticsAndBudget` to `false`, so parsed `transactionCreateSchema` inputs always pass a boolean to `hashMoneyCreateRequest`, and equivalent retries with the field omitted or `false` produce identical hashes.

### Security & Correctness Checks
- **Locking & RLS (`lib/money-ledger.ts`)**: `withMoneyLedger` normalizes workspace UUIDs, acquires SHA-256 advisory locks in deterministic sorted order, enforces a `2s` `lock_timeout` when unset/higher, verifies `app_current_workspace_id() === id` after `setWorkspaceRlsConfig`, and rejects nested calls requesting unacquired workspaces with `FORBIDDEN`.
- **Authorization & Concurrency (`lib/money-services/accounts.ts`, `lib/money-services/workspace-money.ts`)**: Both `createMoneyAccount`, `updateMoneyAccount`, and `patchWorkspaceCurrency` check `assertWorkspaceAppAccess` before and inside the `withMoneyLedger` lock, and `updateMoneyAccount` uses `SELECT ... FOR UPDATE` with `expectedBalanceMinor` (`STALE_BALANCE`) and `checkedMinor` overflow protection.

### Quality checks
Result: clean

### Evidence
- **Modularity & Reuse**: `moneyAccountHasActivity` is defined once in `lib/money-services/accounts.ts` and reused in `lib/money-services/workspace-money.ts` (`patchWorkspaceCurrency`), keeping the activity definition consistent across account creation and currency confirmation.
- **Error Handling & Control Flow**: Service functions validate inputs early with Zod (`accountCreateSchema`, `accountUpdateSchema`, `workspaceCurrencyPatchSchema`, `transactionCreateSchema`), use early returns for no-op updates, and map lock contention (`55P03`, `40P01`) uniformly to `MoneyServiceError("LOCK_TIMEOUT", "LOCK_TIMEOUT", true)`.
- **Maintainability**: `hashMoneyCreateRequest` in `lib/money-create-request.ts` normalizes UUID casing, timestamps, and sorted deduplicated tag lists/names cleanly, and `lib/validators/money.ts` keeps schema defaults and refinements centralized.

---
Last stage: adversarial
After signals: Adversarial Result: needs fix; Quality pending
Stop reason: Adversarial review found P1 defects; returning before Quality.

## Merged
**Result:** clean

### Combined Summary
Both `api` and `db` review lenses are **clean** with no Critical or Major findings and no outstanding cross-lens conflicts. Prior gates (`gen1 verify-pass`, `Smoke-Task 3/3`, `Adv`, and `Quality`) are also clean, and the `05-review-log.md` closures (35 PostgreSQL checks and browser acceptance) are verified.

### Cross-Lens Synthesis
- **Idempotency & Transaction Boundaries**: The `api` lens confirms GraphQL create idempotency (`lib/money-create-request.ts`, scoped by `(workspaceId, userSub, clientRequestId)` with normalized `hashMoneyCreateRequest` and `excludeFromAnalyticsAndBudget` defaulting to `false` before hashing) and HTTP statement import idempotency (`app/api/investment/import/commit/route.ts`, validating `investmentImportCommitBodySchema` before `beginIdempotencyRequest` and claiming/completing inside `withMoneyLedger`). The `db` lens confirms `money_create_request` and `investment_statement_source` enforce RLS (`workspace_id = app_current_workspace_id()`) and `withMoneyLedger` enforces deterministic SHA-256 advisory locks and `2s` `lock_timeout`.
- **Money Precision & Ledger Integrity**: The `api` lens verifies `moneyBigInt` (`checkedMinor`) and typed GraphQL inputs (`MoneyAccountCreateInput` omitting `currency`, `MoneyAccountUpdateInput` exposing `expectedBalanceMinor`). The `db` lens confirms matching `BigInt`/`checkedMinor` arithmetic in `lib/money-account-balance.ts` and `lib/money-services/transactions.ts`, `bigint` storage and check constraints in `db/migrations/0057_money_ledger_integrity.sql`, and no unsafe `::int` casts on `SUM(...)` of minor amounts.
- **Tenant Scoping & Workspace Lifecycle**: The `api` lens verifies workspace scoping and auth guards on `PATCH /api/workspace/currency`, `moneyMutations`, and `moneyWorkspaceCurrency`. The `db` lens confirms `withMoneyLedger` (`switchWorkspace`), RLS policies, `lib/workspace-reset.ts` delete ordering, and `scripts/recompute-money-balances.mjs` read-only reconciliation align with those boundaries.
- **Non-blocking Observation**: `lib/money-ledger.ts` (`inWorkspace`) restores `restoreWorkspaceRlsConfig(before)` without `try/finally`, already closed in `05-review-log.md` because errors roll back `set_config(..., true)` via the enclosing transaction/savepoint.

### Next Stage
Ready for `test-full` (stopping at the `test-full` skill boundary).

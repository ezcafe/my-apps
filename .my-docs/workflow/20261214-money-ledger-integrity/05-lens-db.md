**Result:** clean

### DB Review Checklist (`lens-db`)

| Check | Status | Evidence |
| :--- | :--- | :--- |
| Typed columns, nullability, indexes & uniques | Pass | `db/migrations/0057_money_ledger_integrity.sql` adds nullable `opening_balance_minor` (`bigint`), `transfer_direction` (`text`), `balance_applied` (`boolean`), `money_account_workspace_id_uq (workspace_id, id)`, and partial unique index `money_tx_transfer_direction_uq (workspace_id, transfer_pair_id, transfer_direction) WHERE transfer_direction IS NOT NULL`. |
| Migration compatibility (additive & legacy-safe) | Pass | `money_tx_transfer_direction_ck` permits `NULL`, `money_tx_balance_applied_ck` uses `IS DISTINCT FROM false`, and `money_validate_ledger_shape()` short-circuits `UPDATE` when `(kind, transfer_pair_id, transfer_direction)` is unchanged so legacy rows remain valid and updatable. |
| Transaction ownership & locking | Pass | `lib/money-ledger.ts` (`withMoneyLedger`) acquires SHA-256 `pg_advisory_xact_lock` keys in sorted order with a `2s` `lock_timeout` guard and maps `55P03`/`40P01` to `LOCK_TIMEOUT`. `lib/money-account-balance.ts` (`loadTransferPairRows`, `lockAccountsSorted`) and `lib/money-services/transactions.ts` (`loadTxForUpdate`) lock transaction pairs and accounts in deterministic `asc(id)` order with `FOR UPDATE`. |
| Signed balanced transfers | Pass | `lib/money-account-balance.ts` (`effectOnAccount`) enforces paired `out`/`in` legs with distinct accounts, equal positive `amountMinor`, equal `occurredAt`, and matching `transferPairId`. `createMoneyTransaction`, `updateMoneyTransaction`, and `deleteMoneyTransaction` (`applyBalanceAfterTransactionDelete`) apply paired balance deltas atomically. |
| Overflow & aggregate safety | Pass | `lib/money-account-balance.ts` (`applyBalanceDeltaAfterLock`, `accountEffectsForRows`, `applyBalanceAfterTransactionUpdate`) and `lib/money-services/transactions.ts` (`applyTransactionChanges`) compute intermediate sums/deltas in `BigInt` and validate via `checkedMinor`. `money_balance_adjustment_amounts_ck` enforces `[-9007199254740991, 9007199254740991]` and `after_minor::numeric = before_minor::numeric + delta_minor::numeric`. Only `count(*)::int` is cast to `::int` (`listMoneyTopAmounts`, `listMoneyTransactions`). |
| Safe SQL binds & bounded lists | Pass | Drizzle queries use `inArray(...)` (no `ANY(${arr}::type[])` binds). `listMoneyTransactions` uses keyset or offset pagination with `LIMIT` and `readMoneyLedgerPage` aggregates pairs/tags in a single `MATERIALIZED` CTE query. |
| RLS & tenant/ownership isolation | Pass | `db/migrations/0057_money_ledger_integrity.sql` enables and forces RLS on `money_balance_adjustment`, `money_create_request`, and `investment_statement_source` (`workspace_id = app_current_workspace_id()`), and restricts grants to `SELECT, INSERT, DELETE` for `money_app`. `withMoneyLedger` (`switchWorkspace`) verifies `app_current_workspace_id() === id`. |
| Multi-step writes & reset order | Pass | `lib/workspace-reset.ts` (`resetWorkspaceData`) runs inside `withMoneyLedger`, verifies `assertWorkspaceOwner`, and deletes `moneyTransaction` and `moneyBalanceAdjustment` before `moneyAccount` (respecting `ON DELETE RESTRICT`). `05-review-log.md` closure confirms PG 18 at migration 0057 cascades `DELETE FROM workspace` cleanly. |
| Account rebuild & reconciliation | Pass | `scripts/recompute-money-balances.mjs` runs in `REPEATABLE READ READ ONLY`, enforces `money_app` without `rolsuper`/`rolbypassrls`/`money_cron`, verifies `row_security_active(...)` for both legacy and 0057 schemas, binds `app.workspace_id`, and reconciles accounts, transactions, investment links, and adjustments via `reconcileMoneyBalances`. |

### Findings
No Critical or Major findings.

- **Observation (already closed in `05-review-log.md`)**: `lib/money-ledger.ts` (`inWorkspace`) restores `restoreWorkspaceRlsConfig(before)` without `try/finally`, which is safe for all current callers because errors propagate out of the enclosing transaction/savepoint and roll back `set_config(..., true)`.

### Evidence & Verification Referenced
- Scoped implementation reviewed: `db/migrations/0057_money_ledger_integrity.sql`, `lib/money-ledger.ts`, `lib/money-account-balance.ts`, `lib/money-services/transactions.ts`, `scripts/recompute-money-balances.mjs`, `lib/workspace-reset.ts`.
- Prior closure & test context from `05-review-log.md` and stage context: `gen1 verify-pass`, `Smoke-Task 3/3`, `Adv/Quality clean`, and 35 current PostgreSQL checks plus browser acceptance.

Output path: `.my-docs/workflow/20261214-money-ledger-integrity/05-lens-db.md`

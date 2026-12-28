# Analysis — Format amounts with k/m/b & group transactions by date/time

## Summary
- Pure UI change (`Has UI=yes, API=no, DB=no, auth/PII/schema=no`).
- `formatCompactMinor` (`lib/format-money.ts:86-112`) already implements lowercase `k/m/b/t` formatting; 63 call sites already use it, while 82 `formatMinor(` call sites and 1 raw `Intl.NumberFormat` display site (`components/money-statement.tsx:93-95`) remain.
- `money_transaction.occurred_at` (`db/schema/money.ts:197`) and `listMoneyTransactions` (`lib/money-services/transactions.ts:325-372`) already store and return full timezone-aware ISO timestamps.
- `groupTransactionsByDate` (`lib/money-stream-group.ts:95-120`) already groups by UTC date key, sorts groups newest-first, and sorts items within each group by `occurredAt` desc (tie-break by `id` desc).
- `/money` Activity (`components/money-command-center.tsx:693-703`) currently passes `statement` (boolean `true`) to `MoneyTransactionStream`, which enters the flat `statement` branch instead of the standard grouped stream used by `/money/transactions`.

## Complete inventory of `formatMinor(` and `Intl.NumberFormat`

### Display amounts to switch to `formatCompactMinor` (add `title={formatMinor(...)}` where exact inspection helps)
- Statements & detail:
  - `components/money-statement.tsx:79` (Income metric)
  - `components/money-statement.tsx:81` (Budget metric)
  - `components/money-statement.tsx:93-95` (`MoneyStatementFigures` hero — raw `Intl.NumberFormat` → `formatCompactMinor`)
  - `components/money-statement-detail.tsx:46` (detail hero amount)
- Transaction streams, tables & drilldowns:
  - `components/money-transaction-stream.tsx:599` (statement-mode row amount; standard rows at `:687-690` already use `formatCompactMinor` + `title={formatMinor(...)}`)
  - `components/analytics-transactions-table.tsx:305,379` (desktop row + mobile card)
  - `components/analytics-chart-drilldown-modal.tsx:282`
  - `components/investment-chart-drilldown-modal.tsx:111`
  - `components/investment-insights-tables.tsx:90`
  - `components/investment-overview-page.tsx:47-48`
  - `components/investment-settings/investment-statement-import-wizard.tsx:438,603,612,725`
- Loans:
  - `components/loans-dashboard.tsx:218-219`
  - `components/loans-due-banner.tsx:47`
  - `components/loan-detail-page.tsx:262`
  - `components/loan-detail-stats.tsx:62` (matches `:75,90` already compact)
  - `components/loan-installments-table.tsx:136-139`
  - `components/loans-chart-drilldown-modal.tsx:116`
  - `components/loan-create-form.tsx:644,700,765,772,780,829,836,846,856`
  - `components/loan-pay-modal.tsx:73,182`
  - `components/loan-payment-fields.tsx:126,136`
- Money Command Center, Reports, Entry preview, Settings, Forms:
  - `components/money-command-center.tsx:570` (toast), `:771` (accounts list), `:986` (category row — `:985` already has `title={formatMinor(...)}`), `:1171` (account picker `balanceLabel`)
  - `components/money-command-reports-widget.tsx:253,351-352`
  - `components/money-nl-input-bar.tsx:163` (`formattedAmount` preview)
  - `components/money-settings/money-settings-accounts.tsx:277`
  - `components/money-settings/money-settings-budgets.tsx:451,455`
  - `components/money-settings/money-settings-recurrence.tsx:377`
  - `components/money-transaction-form.tsx:690,1200,1385,1477`
  - `components/transaction-edit-form.tsx:419`
  - `components/instrument-ledger-defaults-fields.tsx:37`

### Keep `formatMinor` exact (no behavior change)
- `lib/format-money.ts:38,94` (helper definition & `< 1000` fallback)
- `lib/loans-push-server.ts:21` (push notification exact payment due)
- Hover tooltips (`title={formatMinor(...)}`): `components/analytics-stats.tsx:90,105,141`, `components/investment-insights-dashboard.tsx:372`, `components/investment-insights-stats.tsx:57,76,89`, `components/loan-detail-stats.tsx:57,72,87`, `components/loans-insights-dashboard.tsx:385`, `components/loans-insights-stats.tsx:94,131`, `components/money-command-center.tsx:985`, `components/money-ledger-summary-stats.tsx:57,63,69`, `components/money-transaction-stream.tsx:676`
- Editable input helpers: `lib/money-entry-amount.ts:31` (`formatMoneyEntryAmount`), `lib/format-money.ts:133` (`formatPnlMajorInput`)
- Test contracts: `lib/money-ledger.test.ts:69-70`, `lib/loans-push-server.test.ts:96`

## Reuse & Blast Radius
- Zero `formatMinor` calls in `app/`, `tests/`, or `e2e/`.
- Existing tests to update for new `/money` Activity skeleton parity: `components/money-command-center.test.ts:51` currently matches `<MoneyStatementRowsSkeleton` in `app/(shell)/money/(tabs)/loading.tsx`.
- `MoneyStatementRowsSkeleton` stays exported in `components/money-statement.tsx` because `components/investment-page-skeleton.tsx:67`, `components/money-command-center.tsx:745` (`accountRows`), `components/money-feedback.tsx:152`, and `components/money-transactions-page.tsx:383,503` still consume it.
- `app/(shell)/money/(tabs)/page.tsx` renders `MoneyCommandCenter`; `app/(shell)/money/(tabs)/transactions/page.tsx` renders `MoneyPage` with `view="transactions"`, which mounts `MoneyTransactionStream` in standard grouped mode (`components/money-command-center.tsx:1071`).

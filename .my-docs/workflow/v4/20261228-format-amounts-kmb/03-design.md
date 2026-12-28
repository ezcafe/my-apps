# Design (simple) — Format amounts with k/m/b & group transactions by date/time

**Result:** done
**Confidence:** high — reuses existing `formatCompactMinor`, `groupTransactionsByDate`, and `MoneyTransactionStream` with no DB or API changes.
**Main uncertainty:** UTC vs browser-local display for `HH:mm` row time on late-night transactions (`D3`).
**What would raise confidence:** Manual visual check in light/dark mode on `/money`, `/money/transactions`, and `/money/insights` with offset timestamps (e.g., `+07:00`).

## Change & reuse

- **Reuse / smallest change:**
  - Reuse `formatCompactMinor` (`lib/format-money.ts:86-112`) for all display amounts; keep `formatMinor` exact for `title` hover tooltips, `lib/loans-push-server.ts:21`, and editable input helpers.
  - Reuse `groupTransactionsByDate` (`lib/money-stream-group.ts:95-120`) and add a pure `formatStreamTime(occurredAt: string): string` helper in the same module (`HH:mm` UTC).
  - Reuse `MoneyTransactionStream` (standard grouped mode, `components/money-transaction-stream.tsx`) inside `/money` Activity (`components/money-command-center.tsx:693-703`) via an optional `maxRows?: number` prop instead of the flat `statement` branch.
- **What changes:**
  1. **Time helper & stream grouping:**
     - `lib/money-stream-group.ts`: export `formatStreamTime(occurredAt: string): string` returning 24-hour UTC `HH:mm` (e.g., `"14:15"`), or `""` for invalid timestamps.
     - `components/money-transaction-stream.tsx`:
       - Add optional `maxRows?: number` prop (slices the ordered rows **before** grouping into date headers so total visible rows ≤ `maxRows` while keeping headers accurate).
       - Standard stream rows: render `<time dateTime={row.occurredAt} className="shrink-0 text-sm text-muted tabular-nums">{formatStreamTime(row.occurredAt)}</time>` cleanly using DESIGN_GUIDE tokens (`text-sm text-muted`, no `text-xs`).
       - Statement mode (`statement` prop used by `/investments` via `MoneyTransactionsPage`): group rows under date headers (`<section>` with `MONEY_RECORD_HEADER` / sticky date label) ordered by `occurredAt` desc, show `formatStreamTime(row.occurredAt)`, and replace `formatMinor` at line 599 with `formatCompactMinor` + `title={formatMinor(...)}`.
     - `components/money-command-center.tsx:693-703`: remove `statement` from `/money` Activity's `<MoneyTransactionStream>`, pass `maxRows={5}` and `detailReturnTo={/money?month=...}` so clicking a row still opens transaction detail with back link. Replace fallback `<MoneyStatementRowsSkeleton />` at line 703 with `<MoneyTransactionStreamSkeleton compact showFilters={false} />`.
     - `app/(shell)/money/(tabs)/loading.tsx:15`: replace `<MoneyStatementRowsSkeleton />` with `<MoneyTransactionStreamSkeleton compact showFilters={false} />` for mandatory skeleton parity.
     - `components/money-analytics-skeleton.tsx`: add a matching `h-4 w-11` time placeholder inside `MoneyTransactionStreamSkeleton` rows.
     - `components/money-statement.tsx`: update `MoneyStatementRowsSkeleton` (when `!accountRows`) to mirror date-header + row layout for `statement="full-list"` callers (`/investments`).
     - `components/analytics-transactions-table.tsx`: replace `formatMinor` at lines 305 & 379 with `formatCompactMinor` + `title={formatMinor(...)}`. When `sort === "occurredAt"`, group rows under date headers (respecting `dir`: `desc` default, `asc` reversed) and show `formatStreamTime(tx.occurredAt)` in both desktop table and mobile cards.
  2. **Compact `k/m/b/t` display amounts (all remaining sites from `02-analysis.md`):**
     - `components/money-statement.tsx` (`Income`, `Budget`, and `MoneyStatementFigures` hero replacing raw `Intl.NumberFormat`), `components/money-statement-detail.tsx`.
     - `components/money-command-center.tsx` (`:570, :771, :986, :1171`), `components/money-command-reports-widget.tsx`, `components/money-nl-input-bar.tsx`.
     - `components/money-settings/money-settings-accounts.tsx`, `components/money-settings/money-settings-budgets.tsx`, `components/money-settings/money-settings-recurrence.tsx`.
     - `components/money-transaction-form.tsx`, `components/transaction-edit-form.tsx`, `components/instrument-ledger-defaults-fields.tsx`.
     - `components/analytics-budgets-section.tsx`, `components/analytics-chart-drilldown-modal.tsx`.
     - `components/investment-chart-drilldown-modal.tsx`, `components/investment-insights-tables.tsx`, `components/investment-overview-page.tsx`, `components/investment-settings/investment-statement-import-wizard.tsx`.
     - `components/loans-dashboard.tsx`, `components/loans-due-banner.tsx`, `components/loan-detail-page.tsx`, `components/loan-detail-stats.tsx`, `components/loan-installments-table.tsx`, `components/loans-chart-drilldown-modal.tsx`, `components/loan-create-form.tsx`, `components/loan-pay-modal.tsx`, `components/loan-payment-fields.tsx`.
  3. **Existing tests updated:**
     - `components/money-command-center.test.ts:51` updated to assert `MoneyTransactionStreamSkeleton` in `app/(shell)/money/(tabs)/loading.tsx`.
- **Concrete example:**
  - `150,000,000₫` at `2026-12-28T09:30:00Z` and `250,000₫` at `2026-12-28T14:15:00Z`:
    - Header: **Dec 28**
    - Row 1: `14:15` · dot · `Coffee` · `-250k ₫` (`title="250.000₫"`)
    - Row 2: `09:30` · dot · `Rent` · `-150m ₫` (`title="150.000.000₫"`)
  - Exact values preserved on hover (`title`), in edit inputs (`formatMoneyEntryAmount`), and in loan push notifications (`lib/loans-push-server.ts:21`).
- **UI & DESIGN_GUIDE compliance:**
  - Uses semantic tokens (`text-muted`, `text-foreground`, `text-signal-surplus`, `border-border`), `rounded-[var(--radius-md)]` / `rounded-[var(--radius-sm)]`, minimum `text-sm` (no `text-xs`), CSS-only transitions, `tabular-nums` inherited from body, light/dark mode parity, and zero CLS via updated skeletons.

## Assumptions & risk

- `[assumed — reversible]` **D3:** UTC date bucketing and UTC `HH:mm` row time keep date headers and row times consistent for offset timestamps and match `lib/money-stream-group.test.ts`.
- `[assumed — reversible]` **D4:** `/money` Activity passes `maxRows={5}` to `MoneyTransactionStream` to keep the overview compact while reusing the full stream component.
- `[assumed — reversible]` **D5:** `MoneyStatementFigures` hero uses `formatCompactMinor` + `title={formatMinor(...)}` instead of raw `Intl.NumberFormat`.
- `[assumed — reversible]` **D6:** `AnalyticsTransactionsTable` groups by date headers only when `sort === "occurredAt"`.
- **Test seam:** Pure functions (`formatStreamTime`, `groupTransactionsByDate`, `formatCompactMinor`), SSR/source contract tests (`components/money-command-center.test.ts`, `components/money-transaction-stream.test.ts`), and Playwright UI check across light/dark and 390px/1280px.
- **Verify:** See `04-tasks.md` (`S1`–`S4`, `## Planned tests`, `UI-1`).

## Proposed Has (orchestrator applies to card)

- `Has UI / API / DB / auth/PII/schema`: `yes | no | no | no` (pure UI formatting and `MoneyTransactionStream` reuse; `db/schema/money.ts:197` and `lib/money-services/transactions.ts:325-372` already store/return full ISO `occurredAt` timestamps).

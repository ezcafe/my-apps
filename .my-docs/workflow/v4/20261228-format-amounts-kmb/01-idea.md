# Idea — Format all amounts using k/m/b & group transactions by date, order by time

- **Status:** awaiting confirmation (`hitl:ideation-confirm`)
- **Has UI (tentative):** yes
- **Proposed Has UI / API / DB / auth/PII/schema:** yes | no | no | no
- **Mode:** simple (unchanged)

## Original Request (verbatim)
1. "format all amount in this app using k/m/b"
2. "Option 1. Group transactions by date, order by time"
   *(Note: "Option 1." answered the parent's same-family balanced review prompt; "Group transactions by date, order by time" is a new product requirement added to this run.)*

## Resolved Repo Facts

### 1. Money formatting (`k/m/b`)
- `lib/format-money.ts:86-112` — `formatCompactMinor(minor, currency)` **already exists** and formats amounts ≥ 1,000 using lowercase `k`, `m`, `b`, `t` (e.g., `$1.5k`, `$150k`, `$1.25m`, `$2b`, `500k ₫`, `150m ₫`, `1,5b ₫`). Amounts `< 1000` fall back to `formatMinor(minor, currency)`.
- `lib/format-money.ts:38-56` — `formatMinor(minor, currency)` formats exact amounts (e.g., `$1,500.00`, `3.000.000.000₫`).
- `lib/format-money.ts:115-129` — `formatCompactPercent(percent)` already exists (uses `k`, `M`, `B`, `T`).
- Existing test contracts:
  - `lib/format-money.test.ts:28-50` asserts lowercase `k/m/b` outputs from `formatCompactMinor`.
  - `lib/money-ledger.test.ts:69-70` asserts `formatMinor(3_000_000_000, "VND") === "3.000.000.000₫"` and `formatMinor(101, "USD") === "$1.01"`.
  - `lib/loans-push-server.test.ts:96` references `formatMinor(reminder.paymentMinor, reminder.currency)`.
- Current call counts across `app/`, `components/`, `lib/`:
  - `formatCompactMinor(` — **63** calls (charts, KPI stats, non-statement stream rows).
  - `formatMinor(` — **82** calls across:
    - **Display amounts to switch:**
      - `components/money-statement.tsx:79,81` (`MoneyStatementTotals` Income/Budget) and `components/money-statement.tsx:93-95` (`MoneyStatementFigures` hero Spent uses raw `Intl.NumberFormat` instead of `formatCompactMinor`).
      - `components/money-statement-detail.tsx:46` (detail hero amount).
      - `components/money-transaction-stream.tsx:599` (statement-mode row amount; standard stream rows at lines 687–690 already use `formatCompactMinor` with `title={formatMinor(...)}`).
      - `components/analytics-transactions-table.tsx:305,379`.
      - `components/analytics-budgets-section.tsx:103-104`.
      - `components/analytics-chart-drilldown-modal.tsx:282`.
      - `components/investment-chart-drilldown-modal.tsx:111`.
      - `components/investment-insights-tables.tsx:90`.
      - `components/investment-overview-page.tsx:47-48`.
      - `components/investment-settings/investment-statement-import-wizard.tsx:438,603,612,725`.
      - `components/loans-dashboard.tsx:218-219`, `components/loans-due-banner.tsx:47`, `components/loan-detail-page.tsx:262`, `components/loan-detail-stats.tsx:62` (other metrics in the same card already use `formatCompactMinor`), `components/loan-installments-table.tsx:136-139`, `components/loans-chart-drilldown-modal.tsx:116`.
      - `components/loan-create-form.tsx:644,700,765,772,780,829,836,846,856`, `components/loan-pay-modal.tsx:73,182`, `components/loan-payment-fields.tsx:126,136`.
      - `components/money-command-center.tsx:570,771,986,1171`, `components/money-command-reports-widget.tsx:253,351-352`, `components/money-nl-input-bar.tsx:163`.
      - `components/money-settings/money-settings-accounts.tsx:277`, `components/money-settings/money-settings-budgets.tsx:451,455`, `components/money-settings/money-settings-recurrence.tsx:377`.
      - `components/money-transaction-form.tsx:690,1200,1385,1477`, `components/transaction-edit-form.tsx:419`, `components/instrument-ledger-defaults-fields.tsx:37`.
    - **Hover tooltips (`title={formatMinor(...)}`):** `analytics-stats.tsx`, `investment-insights-dashboard.tsx`, `investment-insights-stats.tsx`, `loan-detail-stats.tsx`, `loans-insights-dashboard.tsx`, `loans-insights-stats.tsx`, `money-command-center.tsx`, `money-ledger-summary-stats.tsx`, `money-transaction-stream.tsx`.
    - **Push notification:** `lib/loans-push-server.ts:21`.
    - **Editable inputs / exact precision helpers (not display amounts):** `formatMoneyEntryAmount` (`lib/money-entry-amount.ts`), `formatPnlMajorInput` (`lib/format-money.ts:133`).

### 2. Grouping transactions by date & ordering by time
- **DB (`db/schema/money.ts:197,218`):** `money_transaction` already stores full timezone-aware timestamps in `occurred_at` (`timestamp(..., { withTimezone: true }).notNull()`) and `created_at`, indexed by `(workspace_id, occurred_at DESC, id DESC)`. **No DB schema change needed.**
- **API (`lib/money-services/transactions.ts:325-372`):** `listMoneyTransactions` already sorts by `occurredAt` (default `desc`, supports `asc`/`desc`) and serializes `occurredAt` as an ISO-8601 string with time. **No API change needed.**
- **Existing grouping utility (`lib/money-stream-group.ts:95-120`):** `groupTransactionsByDate` already groups rows by UTC date key (`new Date(timestamp).toISOString().slice(0, 10)`), sorts date groups newest-first, and sorts items within each date group by `occurredAt` descending (tie-break by `id` descending).
- **UI surfaces:**
  - `components/money-transaction-stream.tsx:629-700` (standard stream): already renders date group `<section>` headers (`Today`, `Yesterday`, `Mon D`), sorted by `occurredAt` desc, but **does not display the time** per row.
  - `components/money-transaction-stream.tsx:582-603` (statement mode): flattens `groups.flatMap(...)` into a single `<ul>` with `<time>{formatStatementDate(group.dateKey)}</time>` per row — **no date group headers and no time shown**.
  - `components/analytics-transactions-table.tsx:299-420`: renders a flat sortable table / mobile cards with date only — **not grouped by date and no time shown**.

## Desired Outcome & Success Example
- Users can scan all monetary amounts quickly in compact lowercase `k/m/b/t` format (e.g., `$1.5k`, `150m ₫`, `1,5b ₫`) while still seeing exact values when hovering (`title`) or editing forms.
- Users can read transaction lists grouped under date headers with items ordered chronologically by time (`occurredAt`).
- **Observable success example:** A workspace with a `150,000,000₫` transaction at `09:30` and a `250,000₫` transaction at `14:15` on Dec 28 shows both under the **Dec 28** header ordered newest-first (`14:15` → `-250k ₫`, then `09:30` → `-150m ₫`), with full exact amounts on hover (`title="150.000.000₫"`) and inside edit inputs.

## Goals, Non-Goals, Anti-Goals, Constraints
- **Goals:**
  - Use existing `formatCompactMinor` (lowercase `k/m/b/t`) consistently across display amount surfaces (statements, tables, cards, modals, stats, dropdown account balances, settings).
  - Keep `formatMinor` exact for hover tooltips (`title`), editable inputs, and automated unit-test contracts.
  - Ensure transaction lists group by date and order by `occurredAt` time consistently across the transaction surfaces chosen below.
- **Non-Goals:**
  - Changing DB schema, migrations, or GraphQL/REST API contracts (`Has API=no`, `Has DB=no`).
  - Changing `formatMoneyEntryAmount` or `formatPnlMajorInput` input formatting behavior.
  - Changing `formatCompactPercent` casing (separate helper).
- **Anti-Goals:**
  - Modifying `formatMinor` itself to return compact strings (would break tooltips, tests, and exactness contracts).
  - Adding new user-configurable settings/toggles for compact vs exact mode.
- **Constraints:**
  - Follow `docs/DESIGN_GUIDE.md` tokens, semantic colors, and light/dark mode parity.
  - Keep loading skeleton parity (`components/*skeleton*.tsx`) aligned if transaction row/group layout changes.

## Attributed Assumptions
- `[repo fact]` `formatCompactMinor` in `lib/format-money.ts:86` already implements lowercase `k/m/b/t` (`$1.5k`, `150m ₫`, `1,5b ₫`).
- `[repo fact]` `money_transaction.occurred_at` and `listMoneyTransactions` already store and return full ISO timestamps with time; no DB/API changes are required.
- `[assumed — pending confirmation]` `formatMinor` stays exact; display callers switch to `formatCompactMinor`, and `title={formatMinor(...)}` tooltips are kept for exact inspection.
- `[assumed — pending confirmation]` Loan push notifications (`lib/loans-push-server.ts:21`) stay exact so users receive exact payment-due figures.

## Open Decisions to Confirm
1. **Exactness boundaries:** Switch all display amounts (including hero statement figure, detail hero, statement rows, tables, loan/investment lists, settings, dropdown balances) to `formatCompactMinor` (lowercase `k/m/b/t`), while keeping `formatMinor` exact for hover tooltips (`title`), editable inputs (`formatMoneyEntryAmount`, `formatPnlMajorInput`), and loan push notifications (`lib/loans-push-server.ts`).
2. **Transaction grouping & time ordering scope:** Apply date grouping + time ordering (newest date first, newest time first within each date, showing time on rows) to:
   - `components/money-transaction-stream.tsx` (both standard stream and statement mode), and
   - `components/analytics-transactions-table.tsx` (when sorted by date; or grouped by date in mobile/desktop view).
3. **Date bucket timezone:** Keep UTC date bucketing (current `groupTransactionsByDate` behavior) or switch to browser local timezone so late-night transactions match the user's local day?

### Playback 1
> Here is my understanding of both parts of your request before moving to design:
>
> **Why it matters:** Large amounts (especially VND) are hard to scan in full, and transactions are easier to follow when grouped by day and ordered by time.
>
> **Scope (UI-only — no DB or API changes needed):**
> - **Compact `k/m/b/t` amounts:** Switch all display amounts across the app to the existing `formatCompactMinor` helper (lowercase `k/m/b/t`, e.g., `$1.5k`, `150m ₫`, `1,5b ₫`), including statement hero/metrics, transaction rows/tables, loan & investment cards/tables, settings lists, and account dropdown balances.
> - **Keep exact where precision matters:** Keep `formatMinor` exact for hover tooltips (`title`), editable inputs (`formatMoneyEntryAmount` / `formatPnlMajorInput`), and loan due push notifications (`lib/loans-push-server.ts`).
> - **Group transactions by date, order by time:** `money_transaction.occurred_at` already stores full timestamps and the API returns ISO timestamps. Update:
>   - `components/money-transaction-stream.tsx` (both standard stream and statement mode) to show date group headers, order rows within each day by `occurredAt` newest-first, and display each row's time.
>   - `components/analytics-transactions-table.tsx` to group rows by date header (when sorted by date) and order by time newest-first with time shown.
> - **Non-goals / preserved behavior:** No DB schema or API changes, no compact/exact toggle setting, and `formatCompactPercent` stays as-is.
>
> **Success example:** Under **Dec 28**, a `14:15` expense of `250,000₫` appears above a `09:30` expense of `150,000,000₫`, rendered as `-250k ₫` and `-150m ₫`, with full exact values (`250.000₫`, `150.000.000₫`) on hover and in edit forms.
>
> Please confirm this playback (or tell me if you want push notifications compact, a different sort direction, local vs UTC date grouping, or to keep statement mode flat).

**User reply (verbatim):** "Confirm + in Activity table of /money page, reuse transaction list component in money/transactions"

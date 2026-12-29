# Idea — Money statement month chips & yesterday-only Activity

## Request

Update "Statement month" to use Chip component to select the date. In money page, Activity shows yesterday transaction only, if no transaction, show it as achievement.

## Goals

1. Replace the native `<input type="month">` labeled `Statement month` in `MoneyStatementPeriod` (`components/money-statement.tsx`) with `MoneyChipSelect` (`components/money-chip-select.tsx`) using recent months (last 24 months in search, top quick picks including the selected month if older).
2. Scope the Money home page (`/money`) **Activity** section (`components/money-command-center.tsx`) to yesterday's transactions only (using the local/browser calendar date, spending-scope accounts: checking/cash/credit, all kinds: expense/income/transfer), regardless of which statement month is selected above.
3. When yesterday has no spending-scope transactions, display a quiet, celebratory achievement state (matching `docs/DESIGN_GUIDE.md` semantic tokens and clean-minimal style) instead of the generic "No spending transactions" empty state.
4. Keep `View all` linked to `/money/transactions?scope=spending&month=<selectedMonth>` and keep statement totals tied to the selected statement month.

## Non-goals

- No new `components/ui/chip.tsx` primitive; reuse `MoneyChipSelect` / `MoneyInlineChips`.
- No API, GraphQL schema, database, or auth changes.
- No change to `/money/transactions` full ledger filtering or pagination.
- No change to other statement pages (`/loans`, `/investments`) beyond `MoneyStatementPeriod` if they share it (verify optional `onChange` behavior: non-interactive period disclosures remain read-only).

## Constraints

- Follow `docs/DESIGN_GUIDE.md` (semantic tokens, concentric radii, light/dark parity, skeleton parity, CSS-only microinteractions, `fx-press`, `IconSwap`, no hardcoded breakpoints).
- Follow `AGENTS.md` testing rules and update unit + E2E tests (`lib/money-statement.test.ts`, `e2e/money-statement.spec.ts`).
- `Has UI=yes`, `Has API=no`, `Has DB=no`, `Has auth/PII/schema=no`. Mode `simple`, Review profile `lite`.

### Playback 1

> **1. Review policy (balanced same-family review)**
> - `design` and `code` run on `gemini-hydrogen-high`; `design-verify-phase` and `code-review-phase` run on `gemini-helium-high` in fresh isolated sessions.
>
> **2. Statement month Chip picker (Option A)**
> - Replace `<input type="month">` in `components/money-statement.tsx` with `MoneyChipSelect` showing recent months (top quick-pick chips including active URL month if older) plus the built-in search covering the past 24 months.
> - Preserves `/money?month=YYYY-MM` URLs, disclosure Escape/focus return, and read-only usage when `onChange` is omitted.
>
> **3. Yesterday Activity on `/money` (Option A + Option A)**
> - Always query yesterday's local calendar date with `MONEY_LEDGER_SPENDING` scope (checking/cash/credit; expense, income, transfer), even when viewing another statement month.
> - When yesterday has 0 rows, show an achievement state (e.g. `"No transactions yesterday"` / `"Clean slate — zero spending activity yesterday."` with an achievement icon).
> - Preserve `View all` linking to `/money/transactions?scope=spending&month=<selectedMonth>` and statement totals for the selected month.

User reply: `1A, 2A, 3A.`

**User reply (verbatim):** "1A, 2A, 3A."

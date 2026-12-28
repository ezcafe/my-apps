# Grill — Design tree

**Result:** frontier-empty

## Codebase facts resolved
- `lib/format-money.ts:86-112`: `formatCompactMinor(minor, currency)` already outputs lowercase `k/m/b/t` (`$1.5k`, `150m ₫`, `1,5b ₫`) and falls back to `formatMinor` for `< 1000`.
- `lib/format-money.ts:38-56`: `formatMinor` is locked to exact formatting by `lib/money-ledger.test.ts:69-70` and `lib/loans-push-server.test.ts:96`.
- `lib/money-stream-group.ts:95-120`: `groupTransactionsByDate` already groups by UTC date key (`new Date(timestamp).toISOString().slice(0, 10)`), orders dates newest-first, and orders items within each day by `occurredAt` desc (tie-break by `id` desc). Verified by `lib/money-stream-group.test.ts`.
- `components/money-command-center.tsx:693-703`: `/money` Activity renders `<MoneyTransactionStream compact statement ... />`, which hits the flat statement branch (`components/money-transaction-stream.tsx:585-603`) instead of the grouped stream rendered by `/money/transactions` (`components/money-command-center.tsx:1071`).
- `components/money-transactions-page.tsx:435`: passes `statement={isStatement ? "full-list" : false}` (where `isStatement` is used by `/investments`).

## Design tree
- **D1 [resolved — Playback 1]:** Keep `formatMinor` exact; switch all display money amounts to `formatCompactMinor` (lowercase `k/m/b/t`) with `title={formatMinor(...)}` for exact hover inspection; keep push notifications (`lib/loans-push-server.ts:21`) and input helpers exact.
- **D2 [resolved — Playback 1]:** Reuse the `/money/transactions` transaction list component (`MoneyTransactionStream` in standard grouped mode) inside `/money` Activity section.
- **D3 [auto-default — matches `lib/money-stream-group.test.ts`]:** Keep UTC date bucketing in `groupTransactionsByDate` and format per-row time in UTC (`HH:mm`, e.g., `14:15`) via a new `formatStreamTime` helper in `lib/money-stream-group.ts`, so a transaction's displayed time always matches the date header it sits under (even across timezone offsets like `+07:00`).
- **D4 [auto-default — matches current `/money` Activity density]:** Add an optional `maxRows?: number` prop to `MoneyTransactionStream` and pass `maxRows={5}` from `/money` Activity so Activity keeps its concise 5-row recent preview while reusing the exact same grouped stream rendering, date headers, dot indicators, time text, compact amounts, hover exact titles, and `detailReturnTo` link behavior as `/money/transactions`.
- **D5 [auto-default — matches `MoneyStatementFigures` layout]:** In `components/money-statement.tsx:93-95`, replace raw `Intl.NumberFormat` with `formatCompactMinor(amountMinor, currency)` and add `title={formatMinor(amountMinor, currency)}` on the hero amount `<p>`. Omit the redundant trailing currency code span when `formatCompactMinor` already includes the symbol, or keep `title` exact and let the hero stay visually clean.
- **D6 [auto-default — matches `components/analytics-transactions-table.tsx` sort behavior]:** Group rows in `AnalyticsTransactionsTable` under date headers only when `sort === "occurredAt"` (respecting `dir` asc/desc); when sorted by amount/category/etc., keep flat sortable rows with row time shown next to the date.

## Material decisions
| ID | Date | Choice | Rationale | Supersedes |
|----|------|--------|-----------|------------|
| D1 | 2026-12-28 | Switch display amounts to `formatCompactMinor`, keep `formatMinor` exact | Confirmed in Playback 1; preserves tooltip, input, push, and test contracts. | — |
| D2 | 2026-12-28 | `/money` Activity reuses standard grouped `MoneyTransactionStream` | Requested verbatim by user ("in Activity table of /money page, reuse transaction list component in money/transactions"). | — |
| D3 | 2026-12-28 | UTC date buckets + UTC `HH:mm` row time (`formatStreamTime`) | `[assumed — reversible]` Prevents day/time mismatch for offset timestamps and preserves `lib/money-stream-group.test.ts`. | — |
| D4 | 2026-12-28 | Optional `maxRows={5}` on `MoneyTransactionStream` for `/money` Activity | `[assumed — reversible]` Preserves concise 5-row Activity overview while eliminating duplicate row rendering logic. | — |
| D5 | 2026-12-28 | `MoneyStatementFigures` uses `formatCompactMinor` + `title={formatMinor(...)}` | `[assumed — reversible]` Removes last raw `Intl.NumberFormat` display site cleanly. | — |
| D6 | 2026-12-28 | `AnalyticsTransactionsTable` groups by date when `sort === "occurredAt"` | `[assumed — reversible]` Preserves sort toggles for non-date columns while delivering date grouping + time ordering. | — |

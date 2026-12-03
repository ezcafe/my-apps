# 01 — Idea: Apply 2036 Minimal UI Across All Money Surfaces

- **Result:** `confirmed`
- **Has UI (tentative):** `yes` (UI-only; no API / DB / auth / schema changes)

## Goal

Apply the 2036 minimal design (`data-style="2036"`) to **all** Money UI pages and components, replacing the legacy Money UI so the entire Money workspace feels like one cohesive 2036 product.

## Current Inventory (2036 vs. Legacy)

### Already on 2036 UI (when `style === "2036"`)
- `/money` (home spending ledger via `MoneyTransactionsPage` -> `MoneyTransactionStream`)
- `/money/new` (`MoneyTransactionForm` NL input bar + token pills + hairline impact strip; falls back to legacy when `isRecurrenceMode` or `style === "quiet"`)
- `/money/insights` (`AnalyticsDashboard` predictive horizon + 3 hairline insight cards + collapsed breakdowns; `/money/analysis` redirects here)
- `/money/settings` (`MoneyWorkspaceSettings` + `SettingsPageLayout` single-column hairline sheet)

### Still Using Legacy UI
1. **Money shell & navigation:** `MoneySectionTabs` (`components/money-section-tabs.tsx`), `MoneyPageHeader` (`components/money-page-header.tsx`), `MoneyRouteLayout` (`components/money-route-layout.tsx`), `MoneyFamilyRouteChrome` (`components/money-family-route-chrome.tsx`).
2. **Ledger & preset routes:** `/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions` — all call `MoneyTransactionsPage` where `use2036Stream` is currently restricted to `!isSection && preset?.title === "Spending" && style === "2036"`.
3. **Transaction edit:** `/money/transactions/[id]` (`TransactionEditFormLazy` / `TransactionEditHeaderSync`).
4. **CSV import:** `/money/import`, `/money/import/[kind]`, `/money/import/all` (`MoneyCsvImportWizard`).
5. **Money settings sub-pages:** `/money/settings/accounts`, `budgets`, `categories`, `merchants`, `recurrence`, `recurrency`, `rules`, `tags` (`components/money-settings/*` and `MoneyTransactionForm` in recurrence mode).
6. **Loading skeletons:** `loading.tsx` and skeleton components for the routes above (skeleton parity required by `AGENTS.md`).

## Non-Goals / Constraints

- No backend, GraphQL schema, or database changes.
- Keep `AGENTS.md` + `docs/DESIGN_GUIDE.md` rules: semantic CSS tokens, concentric `--radius-md` / `--radius-sm`, CSS-only microinteractions, `repeat(auto-fit, minmax(...))`, light & dark mode parity, and mandatory skeleton parity.

## Open Questions for User (Awaiting Confirmation)

1. **Replace `quiet` fallback inside Money, or keep `quiet` toggleable?**
   - **Recommended:** **Replace the legacy `quiet` Money UI** — remove `style === "2036"` vs `"quiet"` branching inside Money components so all Money pages always render the 2036 UI (while `/settings` can still keep `2036` / `Quiet` theme tokens for the rest of the app, or let us know if you want `Quiet` removed from `/settings` too).
   - **Alternative:** Keep the legacy Money UI behind `style === "quiet"` as a fallback.

2. **How should `/money/bills`, `/money/savings`, and `/money/spending` render in 2036?**
   - **Recommended:** Use the 2036 **chronological stream + hairline summary strip + inline expansion** across `/money/spending`, `/money/bills`, `/money/savings`, and `/money/transactions` (with each preset's filter/summary metrics), and give `/money/settings/*`, `/money/import/*`, and `/money/transactions/[id]` the same single-column `max-w-3xl` / `max-w-2xl` hairline sheet treatment.
   - *(You can also reply **"just start"** to accept the recommended defaults and skip straight to design.)*

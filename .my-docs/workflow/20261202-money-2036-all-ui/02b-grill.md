# 02b — Grill

- **Result:** `frontier-empty`
- **Round:** 1 (closed)

## Design Tree & Frontier

1. **Ledger preset routes (`/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions`)**: stream vs. table/filters/bulk parity.
2. **Money shell & navigation**: `MoneySectionTabs`, `MoneyPageHeader`, `MoneyFamilyRouteChrome` (Investments/Loans shared chrome).
3. **Detail & Recurrence forms**: `/money/transactions/[id]` and `MoneyTransactionForm` recurrence mode.
4. **Settings entity sub-pages & CSV import**: `/money/settings/*` and `/money/import/*`.
5. **Embedded section variant (`variant="section"`)**: how `MoneyTransactionsPage` behaves when embedded on family/overview pages.

---

## Round 1

❓ **Q1** - **Stream + advanced filters/bulk parity on `/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions`**: Should all four routes render the 2036 **hairline summary strip + `MoneyTransactionStream`**, while keeping date/account/category/tag filters, bulk selection, and CSV export inside a **collapsed "Filters & actions" hairline disclosure** (instead of the always-open legacy toolbar and table)?

➡️ Yes — use the 2036 hairline summary strip + `MoneyTransactionStream` on all four routes, with advanced filters, bulk actions, and CSV export tucked into a collapsed hairline disclosure.

---

❓ **Q2** - **Money shell & navigation (`MoneySectionTabs` + family chrome)**: Should we update `MoneySectionTabs`, `MoneyPageHeader`, and `MoneyRouteLayout` to a minimal 2036 **hairline pill-tab strip + clean header**, and keep `MoneyFamilyRouteChrome` (Investments/Loans) using the same shared header/token updates without redesigning Investments/Loans page bodies?

➡️ Yes — update Money shell/tabs/header to the 2036 hairline pill-tab strip, and keep `MoneyFamilyRouteChrome` aligned via the shared header/menu without changing Investments/Loans page bodies.

---

❓ **Q3** - **Transaction edit (`/money/transactions/[id]`) & recurrence form**: Should `/money/transactions/[id]` and `MoneyTransactionForm` in recurrence mode use the 2036 **`max-w-2xl` hairline sheet + pill controls** with all edit/recurrence fields visible in hairline sections (rather than hidden behind the NL bar)?

➡️ Yes — use the 2036 `max-w-2xl` hairline sheet + pill controls with edit/recurrence fields directly visible in clean hairline sections.

---

❓ **Q4** - **Settings sub-pages & CSV import (`/money/settings/*`, `/money/import/*`)**: Should all Money settings entity pages (`accounts`, `budgets`, `categories`, `merchants`, `recurrence`, `recurrency`, `rules`, `tags`) and the CSV import wizard use the same **`max-w-3xl` single-column hairline sheet** (`divide-y divide-border rounded-[var(--radius-md)] border border-border bg-surface`) and pill controls as `/money/settings`?

➡️ Yes — unify all `/money/settings/*` entity pages and `/money/import/*` onto the `max-w-3xl` single-column hairline sheet + pill controls.

---

❓ **Q5** - **Embedded `MoneyTransactionsPage` (`variant="section"`)**: When `MoneyTransactionsPage` is rendered with `variant="section"` (embedded inside Investments/Loans/overview), should it also render `MoneyTransactionStream` (compact hairline list) instead of the legacy `AnalyticsTransactionsTableLazy`?

➡️ Yes — switch `variant="section"` to a compact `MoneyTransactionStream` as well so no legacy transaction table remains anywhere in Money.

## User Answers (Round 1)

- **Q1 (Ledger preset routes):** Approved — use 2036 hairline summary strip + `MoneyTransactionStream` on `/money/bills`, `/money/savings`, `/money/spending`, `/money/transactions`, with advanced filters/bulk/CSV export in a collapsed hairline disclosure.
- **Q2 (Money shell & navigation):** Approved — update `MoneySectionTabs`, `MoneyPageHeader`, `MoneyRouteLayout` to 2036 hairline pill-tab strip; keep `MoneyFamilyRouteChrome` aligned via shared header/menu without changing Investments/Loans page bodies.
- **Q3 (Detail & recurrence form):** Approved — use 2036 `max-w-2xl` hairline sheet + pill controls with edit/recurrence fields directly visible in hairline sections for `/money/transactions/[id]` and recurrence mode.
- **Q4 (Settings & import sub-pages):** Approved — unify all `/money/settings/*` entity pages and `/money/import/*` onto the `max-w-3xl` single-column hairline sheet + pill controls.
- **Q5 (Embedded section variant):** Approved — switch `variant="section"` in `MoneyTransactionsPage` to a compact `MoneyTransactionStream` so no legacy transaction table remains in Money.

**Frontier status:** Empty — all 5 design tree nodes settled. Ready for `design`.

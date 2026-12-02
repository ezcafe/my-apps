# 02 — Analysis: Minimal 2036 App UI Redesign

- **Result:** `done`

## Context & Constraints

- **Scope (`01-idea.md`):** Redesign `/money/new`, `/money` (`/money/transactions` redirects to `/money`), `/money/insights` (`/analytics` redirects to `/money/insights`), `/settings`, and `/money/settings` into a minimal, dark-first 2036 UI with client-side NL parsing and local state for UI-only previews, keeping all existing backend APIs and DB schema untouched.
- **Repo rules (`AGENTS.md` & `docs/DESIGN_GUIDE.md`):**
  - Consume semantic CSS tokens from `app/globals.css` and primitives from `components/ui/*` (no hard-coded hex in feature JSX).
  - Concentric radii (`--radius-md` outer, `--radius-sm` inner), CSS-only microinteractions, exact `transition-[...]` properties, `repeat(auto-fit, minmax(...))` / container queries.
  - Charts must use `@visx/*` v4.0 and `lib/theme-chart-palette.ts` (`colorByIndex`).
  - **Skeleton parity is mandatory** on every modified screen (`loading.tsx` and skeleton components).
  - All changes must work in both light and dark modes in `/settings`.

## Risks & Architectural Tension Points

1. **Shared component blast radius (`/money` vs `/money/spending` vs `/money/bills`):**
   - `/money/transactions` redirects to `/money`, which renders `MoneyTransactionsPage`. Other presets (`/money/spending`, `/money/bills`) also render `MoneyTransactionsPage`. Changes to `MoneyTransactionsPage` must cleanly support all presets or scope 2036-specific behavior without breaking `/money/bills` or `/money/spending`.
2. **2036 Palette vs `quiet` Theme Tokens:**
   - The 2036 spec uses `#101012` canvas, `#18181B` elevated surfaces, `rgba(255,255,255,0.08)` hairline dividers, and emerald/amber/coral semantic signals (`#34D399`, `#FBBF24`, `#F87171`).
   - `app/globals.css` currently defines `data-style="quiet"` with `#171717` / `#1a1a1a` dark and `#fafafa` / `#ffffff` light + teal `#0d9488` / `#2dd4bf` accent. We need to decide whether to update `quiet` tokens directly or introduce a `2036` style preset (with a light-mode counterpart).
3. **Inline Row Expansion vs Detail Route (`/money/transactions/[id]`):**
   - The 2036 spec asks for smooth inline row expansion (no modal) with quick actions, while `/money/transactions/[id]` already exists as a full edit page. Supporting inline expansion with a secondary link to `/money/transactions/[id]` preserves both workflows.
4. **Analytics Simplification vs Existing Charts:**
   - `AnalyticsDashboard` currently renders multiple `@visx` chart cards (`IncomeVsExpenseCard`, `SpendByCategoryCard`, `MoneyFlowSankeyCard`, etc.). Replacing the primary view with the 2036 Predictive Horizon scrubber + 3 hairline insight cards risks hiding existing breakdowns unless we keep a clean disclosure/toggle for classic breakdowns.
5. **Dual Settings Routes (`/settings` vs `/money/settings`):**
   - `/settings` manages app-wide settings (Appearance, Account, Workspaces, API tokens, Apple Wallet); `/money/settings` manages Money entities (Accounts, Categories, Budgets, Recurrence, Rules, Merchants, Tags). Both need the 2036 single-column hairline sheet treatment while keeping their distinct data scopes.

## Open Questions (Frontier for Grill)

1. Theme preset strategy: Update `quiet` tokens vs add `data-style="2036"` preset (defaulting to 2036)?
2. `/money/insights` classic charts: Keep existing `@visx` breakdowns behind a subtle "More breakdowns" disclosure below the 3 insight cards, or remove them from `/money/insights`?
3. `/money` inline row expansion: Keep a "Full edit" link to `/money/transactions/[id]` inside the expanded row, or remove the detail page link?
4. `/settings` & `/money/settings` scope: Keep existing Money entity sub-routes (`/money/settings/accounts`, etc.) accessible from the compact 2036 sheet rows, or inline-only?

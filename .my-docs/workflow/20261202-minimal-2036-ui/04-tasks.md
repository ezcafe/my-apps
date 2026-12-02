# 04 — Tasks & TDD Plan: Minimal 2036 App UI Redesign

- **Result:** `done`

## Task Breakdown (TDD Order)

### Task 1: 2036 Theme Preset & Chart Palette
- **Files:** `app/globals.css`, `lib/theme-init-script.ts`, `components/theme-provider.tsx`, `lib/theme-chart-palette.ts`, `components/theme-settings.tsx`
- **Scope:**
  - Add `:root[data-style="2036"]` (light & dark) tokens in `app/globals.css`, default `:root:not([data-style])` to `2036`, register `--color-signal-surplus`/`--color-signal-warn`/`--color-signal-debt` in `@theme inline`, and add matching `--signal-*` fallback values in `:root[data-style="quiet"]` (light & dark).
  - Update `themeInitInlineScript()` and `ThemeProvider` to support `StylePreset = "2036" | "quiet"` (default `"2036"`, persisted in `workspace_style`), syncing `localStorage` in `useEffect` after mount so SSR and initial client render match without hydration mismatch.
  - Add `CHART_PALETTE_2036_LIGHT` / `CHART_PALETTE_2036_DARK` in `lib/theme-chart-palette.ts`.
  - Add `2036` / `Quiet` preset selector in `components/theme-settings.tsx`.
- **Planned tests:**
  - Unit: `lib/theme-init-script.test.ts` — verify `themeInitInlineScript()` defaults `dataset.style` to `"2036"`, honors stored `"quiet"`, and `resolveThemePreference()` resolves light/dark/system.
  - Unit: `lib/theme-chart-palette.test.ts` — verify `chartPaletteFor("2036", "dark")` and `chartPaletteFor("2036", "light")` return 8 valid hex colors and `colorByIndex` wraps cleanly.

### Task 2: Natural-Language Input & Impact Preview (`/money/new`)
- **Files:** `lib/money-nl-parser.ts`, `components/money-nl-input-bar.tsx`, `components/money-transaction-form.tsx`, `components/money-dashboard-skeleton.tsx`
- **Scope:**
  - Create pure `parseTransactionNL` helper (amount with `k`/`m`/`$`/VND, kind detection, category & account matching, split hint).
  - Refactor `MoneyTransactionForm` into a `max-w-2xl mx-auto` 2036 canvas with NL command bar, interactive token pills, tactile keypad toggle, hairline `Daily Safe-to-Spend` impact strip, `Confirm & Route` (`⌘ + Enter`) CTA, and collapsible "All fields" disclosure.
  - Preserve `initialKind` and `initialInstrumentId` deep links by pre-populating the 2036 token pills and auto-expanding `"All fields"` when `initialInstrumentId` or investment fields are active.
  - Update `money-dashboard-skeleton.tsx` for skeleton parity.
- **Planned tests:**
  - Unit: `lib/money-nl-parser.test.ts` — test `"Lunch $24.50"`, `"Split Uber 420k with Minh"`, `"Salary 25m"`, empty/invalid strings, and category/account matching.
  - E2E: `e2e/money-2036-new.spec.ts` (or extend existing money E2E) — type NL input, verify live token pills + impact strip render, toggle keypad, submit or verify `Confirm & Route`.

### Task 3: Chronological Transaction Stream & Inline Expansion (`/money`)
- **Files:** `lib/money-stream-group.ts`, `components/money-transaction-stream.tsx`, `components/money-transactions-page.tsx`, `app/(shell)/money/(tabs)/loading.tsx`, `components/money-analytics-skeleton.tsx`
- **Scope:**
  - Create pure `groupTransactionsByDate` & `filterStreamMode` (`All`, `Needs Review`, `Recurring`) helpers.
  - Build `MoneyTransactionStream` with sticky date headers, daily net delta, 4-point rows, CSS-only inline row expansion, quick actions (category/duplicate/delete), and subtle **"Full edit"** link to `/money/transactions/[id]`.
  - Render the 2036 stream in `MoneyTransactionsPage` when `preset === "spending"` and `style === "2036"`, while keeping `"bills"`, `"savings"`, and `quiet` `"spending"` on the classic ledger layout.
  - Update `MoneyLedgerPageSkeleton` in `components/money-analytics-skeleton.tsx` (rendered by `app/(shell)/money/(tabs)/loading.tsx`) so `/money`'s loading skeleton mirrors the 2036 chronological stream layout (search pill + mode toggles + sticky date groups) with zero CLS.
- **Planned tests:**
  - Unit: `lib/money-stream-group.test.ts` — test chronological date grouping, daily net cash-flow delta calculation, and `Needs Review` / `Recurring` filtering.
  - E2E: `e2e/money-2036-stream.spec.ts` — verify sticky date headers, mode toggle switching, inline row expansion without modal, and presence of `"Full edit"` link.

### Task 4: Predictive Horizon Scrubber & 3 Insight Cards (`/money/insights`)
- **Files:** `lib/money-horizon-projection.ts`, `components/analytics-chart-cards/predictive-horizon-chart.tsx`, `components/analytics-dashboard.tsx`, `app/(shell)/money/(tabs)/insights/loading.tsx`, `components/money-analytics-skeleton.tsx`
- **Scope:**
  - Create pure `buildHorizonSeries` helper (historical actuals + dashed projection for `30D`, `1Y`, `Debt-Free Horizon`) and insight card metric derivations (`Cash-Flow Guardrail`, `Debt Velocity`, `Portfolio Drift`).
  - Build `PredictiveHorizonChart` using `@visx/*` v4.0 with floating crosshair pill.
  - Update `AnalyticsDashboard` with hero metric, period selector, scrubber chart, 3 hairline insight cards, and collapsed **"More breakdowns"** disclosure wrapping existing `@visx` cards.
  - Update insights loading skeleton for parity.
- **Planned tests:**
  - Unit: `lib/money-horizon-projection.test.ts` — test `30D`, `1Y`, and `Debt-Free Horizon` projection points, guardrail/velocity/drift calculations, and empty-data edge cases.
  - E2E: `e2e/money-2036-insights.spec.ts` — verify hero metric, period switch, 3 insight cards, and `"More breakdowns"` disclosure expanding classic charts.

### Task 5: Single-Column Hairline Settings (`/settings` & `/money/settings`)
- **Files:** `components/settings/settings-page-layout.tsx`, `components/settings/settings-client-layout.tsx`, `components/money-workspace-settings.tsx`, `app/(shell)/settings/loading.tsx`, `components/money-tab-content-fallback.tsx`
- **Scope:**
  - Update `SettingsPageLayout` to a `max-w-3xl mx-auto` single-column hairline sheet with instant jump-search bar.
  - Add `Autonomous Rules & Preferences` (toggles/sliders + `Connected Institutions` preview rows persisted in `localStorage`) and compact hairline links to existing Money entity sub-pages (`Accounts`, `Categories`, `Recurrence`, `Budgets`, `Rules`, `Merchants`, `Tags`, `CSV Import`) in `MoneyWorkspaceSettings`.
  - Update settings loading skeletons for parity.
- **Planned tests:**
  - Unit: `lib/money-2036-prefs.test.ts` — test `localStorage` read/write/clamp for `Autonomous Rules & Preferences` sliders/toggles.
  - E2E: `e2e/money-2036-settings.spec.ts` — verify single-column layout, instant search filtering, style preset switch (`2036` <-> `Quiet`), and compact Money sub-route links.

## Verification Gates
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test` (all new + existing unit tests pass)
- `pnpm test:e2e` (light & dark mode visual/functional checks on all 5 routes)

# 05 — Code Review Log: Minimal 2036 App UI Redesign

- **Stage:** `code-review-phase` (profile `lite`)
- **Targets:** `app/globals.css`, `lib/theme-init-script.ts`, `components/theme-provider.tsx`, `lib/theme-chart-palette.ts`, `components/theme-settings.tsx`, `lib/money-nl-parser.ts`, `components/money-nl-input-bar.tsx`, `components/money-transaction-form.tsx`, `lib/money-stream-group.ts`, `components/money-transaction-stream.tsx`, `components/money-transactions-page.tsx`, `lib/money-horizon-projection.ts`, `components/analytics-chart-cards/predictive-horizon-chart.tsx`, `components/analytics-2036-horizon.tsx`, `components/analytics-dashboard.tsx`, `components/settings/settings-page-layout.tsx`, `lib/money-2036-prefs.ts`, `components/money-workspace-settings.tsx`, and skeleton/loading files (`components/money-dashboard-skeleton.tsx`, `components/money-analytics-skeleton.tsx`, `components/money-tab-content-fallback.tsx`, `app/(shell)/settings/loading.tsx`)

---

## Adv

- **Result:** `clean`
- **Design & Scope Alignment:**
  - **2036 Theme Preset (`app/globals.css`, `lib/theme-init-script.ts`, `components/theme-provider.tsx`, `lib/theme-chart-palette.ts`, `components/theme-settings.tsx`):** `:root[data-style="2036"]` (light & dark) and `:root:not([data-style])` tokens match `03-design.md`, while `:root[data-style="quiet"]` (light & dark) is preserved with `--signal-surplus`, `--signal-warn`, and `--signal-debt` fallbacks. `ThemeProvider` initializes `style` to `"2036"` for SSR/first-render parity and syncs `workspace_style` from `localStorage` after mount to avoid React 19 hydration mismatches.
  - **`/money/new` (`lib/money-nl-parser.ts`, `components/money-nl-input-bar.tsx`, `components/money-transaction-form.tsx`):** Preserves `initialKind`, `instrumentPrefillId`, investment/loan ledger fields, and auto-expands `"All fields"` when `instrumentPrefillId` or `investment`/`loan` kinds are active. `isRecurrenceMode` keeps the classic form.
  - **`/money` (`lib/money-stream-group.ts`, `components/money-transaction-stream.tsx`, `components/money-transactions-page.tsx`):** 2036 stream renders only when `!isSection && preset?.title === "Spending" && style === "2036"`, keeping `"bills"`, `"savings"`, and `quiet` `"spending"` on the classic `AnalyticsTransactionsTableLazy`.
  - **`/money/insights` (`lib/money-horizon-projection.ts`, `components/analytics-chart-cards/predictive-horizon-chart.tsx`, `components/analytics-2036-horizon.tsx`, `components/analytics-dashboard.tsx`):** `Analytics2036Horizon` wraps existing stats and chart breakdowns behind the collapsed `"More breakdowns"` disclosure when `style === "2036"`.
  - **`/settings` & `/money/settings` (`components/settings/settings-page-layout.tsx`, `lib/money-2036-prefs.ts`, `components/money-workspace-settings.tsx`):** Single-column `max-w-3xl` hairline layout on `2036` with instant search filtering; `quiet` sidebar layout remains intact.
- **Non-Blocking Edge-Case Notes:**
  - `components/money-transaction-stream.tsx:116` uses `new Date().toISOString().slice(0, 10)` (UTC) for `todayKey` rather than local calendar date, which can shift `"Today"`/`"Yesterday"` labels near UTC midnight.
  - `components/money-transaction-stream.tsx:189,208` filters `search` and `mode` client-side on the active page (`40` rows) without resetting `page` to `1`.
  - `components/money-transactions-page.tsx:525` still falls back to `MoneyAnalyticsTransactionsTableSkeleton` while `lookupsReady` is false, even when `use2036Stream` is true (though `app/(shell)/money/(tabs)/loading.tsx` -> `MoneyLedgerPageSkeleton` has full stream parity).

---

## Quality

- **Result:** `clean`
- **Verification:**
  - `pnpm typecheck`: passed (`0` errors).
  - `pnpm test`: passed (`1628` pass, `0` fail, `27` skipped in unit suite; `23` pass, `0` fail in handler suite), including all 6 new test files (`lib/theme-init-script.test.ts`, `lib/theme-chart-palette.test.ts`, `lib/money-nl-parser.test.ts`, `lib/money-stream-group.test.ts`, `lib/money-horizon-projection.test.ts`, `lib/money-2036-prefs.test.ts`).
  - `pnpm lint`: `0` new errors in changed/new files (1 pre-existing `@next/next/no-html-link-for-pages` error in `components/money-workspace-settings.tsx:349` on `/api/money/export/all/`; intentional `react-hooks/set-state-in-effect` warnings in `components/theme-provider.tsx:106` and `components/money-workspace-settings.tsx:92` for hydration-safe `localStorage` sync).
- **AGENTS.md & `docs/DESIGN_GUIDE.md` Compliance:**
  - **Tokens & Concentric Radii:** Semantic tokens used throughout; outer cards use `rounded-[var(--radius-md)]` and nested pills/rows use `rounded-[var(--radius-sm)]`.
  - **Transition Specificity:** Explicit properties (`transition-[background-color,border-color,transform]`, `transition-[grid-template-rows,opacity]`, `transition-colors`); no `transition-all`.
  - **Fluid Layout & Charts:** `repeat(auto-fit, minmax(min(100%, ...), 1fr))` used for grids; `PredictiveHorizonChart` uses `@visx/*` and `colorByIndex(resolved, ..., style)`.
  - **Skeleton Parity:** `MoneyDashboardSkeleton`, `MoneyLedgerPageSkeleton`, `MoneyAnalyticsPageSkeleton`, `SettingsLoading`, and `MoneyTabContentFallback` updated to mirror the 2036 live layouts.

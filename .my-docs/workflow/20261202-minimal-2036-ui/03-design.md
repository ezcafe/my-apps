# 03 — Design: Minimal 2036 App UI Redesign

- **Result:** `done`
- **Targets:** Shared 2036 Theme Preset (`app/globals.css`, `ThemeProvider`, `themeInitInlineScript`, `lib/theme-chart-palette.ts`), `/money/new`, `/money` (`/money/transactions`), `/money/insights`, `/settings`, `/money/settings`
- **Constraints:** UI-only (no DB/API/schema changes); `AGENTS.md` + `docs/DESIGN_GUIDE.md` compliant (semantic CSS tokens, concentric `--radius-md`/`--radius-sm`, CSS-only microinteractions, `repeat(auto-fit, minmax(...))`, `@visx/*` v4.0, light & dark modes, mandatory skeleton parity).

---

## Architecture Options

### Option A: Dual-Preset Token Layer (`data-style="2036"` default + `quiet` preserved) with 2036 View Components (Recommended)

- **Explanation:** Add a new `:root[data-style="2036"]` (light & dark) token block in `app/globals.css`, make `"2036"` the default in `themeInitInlineScript()` and `ThemeProvider` (persisted via `workspace_style` in `localStorage`), and allow switching between `2036` and `quiet` in `/settings`. Build focused 2036 UI components (e.g. `MoneyNLInputBar`, `MoneyTransactionStream`, `PredictiveHorizonChart`, `SettingsSheet`) that consume semantic CSS tokens (`--background`, `--surface`, `--border`, `--accent`, `--signal-surplus`, `--signal-warn`, `--signal-debt`) and delegate mutations/queries to existing GraphQL hooks.
- **Concrete example (`app/globals.css` + `lib/theme-init-script.ts`):**
  ```css
  :root[data-style="2036"].dark {
    --background: #101012;
    --surface: #18181b;
    --border: rgb(255 255 255 / 0.08);
    --signal-surplus: #34d399;
    --signal-warn: #fbbf24;
    --signal-debt: #f87171;
  }
  :root[data-style="2036"] {
    --background: #f9fafb;
    --surface: #ffffff;
    --border: rgb(0 0 0 / 0.08);
    --signal-surplus: #059669;
    --signal-warn: #d97706;
    --signal-debt: #dc2626;
  }
  ```
- **Pros:**
  - Zero regression risk for `quiet` users — switching back in `/settings` is instant.
  - Keeps non-Money modules (Baby, Foods, Admin) clean and functional using standard semantic tokens.
  - Clean separation between pure client helpers (`parseTransactionNL`, stream grouping, horizon projection) and existing GraphQL data layer.
- **Cons:**
  - Slightly more CSS variables to maintain across two presets (`2036` and `quiet`) in `app/globals.css` and `lib/theme-chart-palette.ts`.

### Option B: In-Place Overwrite of `data-style="quiet"`

- **Explanation:** Replace the existing `#171717`/`#fafafa` tokens inside `data-style="quiet"` directly with the 2036 palette and force all screens into the 2036 layout without a style switcher.
- **Concrete example:**
  ```css
  :root[data-style="quiet"].dark {
    --background: #101012;
    --surface: #18181b;
    --border: rgb(255 255 255 / 0.08);
  }
  ```
- **Pros:**
  - Smaller CSS diff; only one preset to maintain.
- **Cons:**
  - Removes the existing `quiet` teal preset, violating Q1's settled requirement to keep `quiet` selectable in `/settings`.
  - Higher visual blast radius on unrelated routes that expect `quiet` contrast ratios.

**Recommendation:** **Option A** — it satisfies Q1 directly, keeps `quiet` intact as a fallback, and isolates 2036 tokens and chart palettes cleanly.

---

## Component & Data Flow Design

### 1. Shared 2036 Theme & Shell
- **`app/globals.css`:**
  - Add `:root[data-style="2036"]` (light) and `:root[data-style="2036"].dark` (dark-first `#101012` canvas, `#18181B` elevated surface, `rgb(255 255 255 / 0.08)` hairline border, `--radius: 0.75rem`, `--radius-inner: 0.5rem`, semantic `--signal-surplus`, `--signal-warn`, `--signal-debt`, and `--chart-0..7`).
  - Move `:root:not([data-style])` to default to `2036` (matching `themeInitInlineScript`), while keeping `:root[data-style="quiet"]` and `:root[data-style="quiet"].dark` intact.
  - Register `--color-signal-surplus: var(--signal-surplus)`, `--color-signal-warn: var(--signal-warn)`, `--color-signal-debt: var(--signal-debt)` inside `@theme inline`, and define matching `--signal-surplus`, `--signal-warn`, `--signal-debt` fallback values in `:root[data-style="quiet"]` (light & dark) so Tailwind utilities (`text-signal-surplus`, etc.) and CSS variables resolve cleanly in both presets.
- **`lib/theme-init-script.ts` & `components/theme-provider.tsx`:** Add `STYLE_STORAGE_KEY = "workspace_style"`, `StylePreset = "2036" | "quiet"` (default `"2036"`). Pre-paint script sets `d.dataset.style` before hydration to prevent FOUC. To prevent React 19 SSR/client hydration mismatches on style-branched DOM structures (e.g., `SettingsPageLayout` sidebar vs single-column sheet), `ThemeProvider` initializes `style` to `"2036"` on SSR and first client render, then syncs stored `workspace_style` in `useEffect` after mount (or defers style-branched layout differences until mounted).
- **`lib/theme-chart-palette.ts`:** Add `CHART_PALETTE_2036_LIGHT` and `CHART_PALETTE_2036_DARK` to `CACHE` and `EXPENSE_HOT_PASTEL`.
- **`components/theme-settings.tsx`:** Add a `Style preset` segmented control (`2036` / `Quiet`) alongside `System` / `Light` / `Dark` mode, using `withViewTransition`.

### 2. Manual Input (`/money/new` — `components/money-transaction-form.tsx`)
- **Pure parser (`lib/money-nl-parser.ts`):** `parseTransactionNL(input, context)` extracts:
  - Amount (supports `$24.50`, `420k`, `1.2m`, `500000`, VND/USD suffixes).
  - Kind (`expense` default, `income` for keywords like `salary`/`refund`/`received`, `transfer` for `transfer`/`move`).
  - Category & account fuzzy match against loaded `categories` and `accounts`.
  - Split/loan hint badge (UI-only preview pill when `split`/`with` is detected).
- **UI Layout (`max-w-2xl mx-auto`):**
  - Borderless NL command input (`⌘K` / autofocus) at top.
  - Interactive token pills beneath (amount, kind, category, account, date) — clicking any pill opens an inline compact selector or tactile numeric keypad.
  - **Deep-link preservation:** Preserve `initialKind` and `initialInstrumentId` props from `/money/new` search params to pre-populate the 2036 token pills, and auto-expand the `"All fields"` disclosure when `initialInstrumentId` or investment fields are active.
  - **Hairline Impact Preview Strip:** Computes projected `Daily Safe-to-Spend` and budget delta client-side from `moneyFormBudgetStatusQueryOptions` + `moneyBootstrapQueryOptions`.
  - **Full-width `Confirm & Route` pill CTA (`⌘ + Enter`):** Submits via existing `MONEY_TRANSACTION_CREATE_MUTATION`.
  - **"All fields" inline disclosure:** Reveals remaining optional fields (merchant, tags, note, investment ledger fields) without a modal.

### 3. List Transactions (`/money` & `/money/transactions` — `components/money-transactions-page.tsx`)
- **Preset & style routing:** `/money` (`app/(shell)/money/(tabs)/page.tsx`) passes `preset={MONEY_LEDGER_SPENDING}` (`"spending"`). Render the 2036 chronological stream when `preset === "spending"` and `style === "2036"`, while keeping `"bills"` / `"savings"` (and `"spending"` when `style === "quiet"`) using the classic ledger layout.
- **Top bar:** Conversational search pill + 3 mode toggles (`All`, `Needs Review`, `Recurring`). `Needs Review` filters client-side for rows missing category or account, or flagged for review.
- **Chronological Stream (`components/money-transaction-stream.tsx`):**
  - Grouped by local date (`Today`, `Yesterday`, `MMM D`) with sticky date headers (`position: sticky; top: 0`) showing daily net cash-flow delta (`+` `--signal-surplus` / `-` `--signal-debt`, `tabular-nums`).
  - **4 data points per row:** category color dot, merchant/note title, subtle account pill, right-aligned `tabular-nums` amount.
  - **Smooth Inline Expansion (no modal):** Clicking a row toggles an inline CSS grid-row expansion (`transition-[grid-template-rows,opacity]`) with quick inline actions (category quick-pick, duplicate, delete via `MONEY_TRANSACTION_DELETE_MUTATION`) and a subtle **"Full edit"** link to `/money/transactions/[id]`.

### 4. Analytics Charts (`/money/insights` — `components/analytics-dashboard.tsx`)
- **Hero + Period Selector:** Top-left hero metric (Net Cash Flow / Projected Balance in `tabular-nums`) + `30D` | `1Y` | `Debt-Free Horizon` pill selector.
- **Predictive Horizon Scrubber (`components/analytics-chart-cards/predictive-horizon-chart.tsx`):**
  - Built with `@visx/responsive`, `@visx/scale`, `@visx/shape`, `@visx/curve`, `@visx/group`.
  - Solid historical actuals line on the left (from existing `overview` / `atf` series), dashed projection line on the right (pure client-side projection helper `lib/money-horizon-projection.ts`), and a floating crosshair pill on pointer hover/touch.
- **3 Hairline Insight Cards:** `Cash-Flow Guardrail`, `Debt Velocity`, `Portfolio Drift` in a `repeat(auto-fit, minmax(220px, 1fr))` grid with `1px` hairline borders.
- **"More breakdowns" Disclosure (Q2):** Collapsed by default below the 3 cards; expanding reveals existing `@visx` cards (`IncomeVsExpenseCard`, `SpendByCategoryCard`, `MoneyFlowSankeyCard`, etc.).

### 5. Settings (`/settings` & `/money/settings`)
- **Single-Column Hairline Sheet (`components/settings/settings-page-layout.tsx`):**
  - Replace the left multi-column sidebar on `2036` style with a `max-w-3xl mx-auto` single-column sheet, instant jump-search bar at top, and hairline-separated sections.
- **`/settings`:** `Appearance` (`2036` / `Quiet` + `System` / `Light` / `Dark`), `Account`, `Workspaces`, `API Tokens`, `Apple Wallet`, `Danger Zone`.
- **`/money/settings` (`components/money-workspace-settings.tsx`):**
  - `Autonomous Rules & Preferences` section with precision toggles/sliders (`Auto-sweep surplus`, `Round-up to debt`, `Anomaly alert threshold`) and `Connected Institutions` sync status rows stored in `localStorage` (`money_2036_prefs`) as UI-only previews.
  - Compact hairline navigation rows linking to existing Money entity sub-pages (`Accounts`, `Categories`, `Recurrence`, `Budgets`, `Rules`, `Merchants`, `Tags`, `CSV Import`).

### 6. Mandatory Skeleton Parity
- Update `components/money-dashboard-skeleton.tsx`, `components/money-analytics-skeleton.tsx` (including `MoneyLedgerPageSkeleton` used by `/money`), `components/money-tab-content-fallback.tsx`, `app/(shell)/money/(tabs)/loading.tsx`, `app/(shell)/money/(tabs)/insights/loading.tsx`, and `app/(shell)/settings/loading.tsx` so element order, max-width containers (`max-w-2xl`, `max-w-3xl`), hairline dividers, and `--radius-md` / `--radius-sm` match the live 2036 UI with zero CLS.

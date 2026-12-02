# 02 — Codebase Skim

- **Result:** `done`

## Key Files & Route Mapping

| Target Route | Entry File | Primary Client Component(s) | Skeleton / Fallback |
|---|---|---|---|
| `/money` (and `/money/transactions` redirect) | `app/(shell)/money/(tabs)/page.tsx`, `app/(shell)/money/(tabs)/transactions/page.tsx` | `components/money-transactions-page.tsx`, `components/analytics-transactions-table.tsx`, `components/analytics-stats.tsx` | `app/(shell)/money/(tabs)/loading.tsx`, `components/money-dashboard-skeleton.tsx` |
| `/money/new` | `app/(shell)/money/(tabs)/new/page.tsx` | `components/money-transaction-form.tsx` | `components/money-dashboard-skeleton.tsx` |
| `/money/insights` (and `/analytics` redirect) | `app/(shell)/money/(tabs)/insights/page.tsx`, `app/(shell)/analytics/page.tsx` | `components/analytics-dashboard.tsx`, `components/analytics-chart-cards/*` | `app/(shell)/money/(tabs)/insights/loading.tsx`, `components/money-analytics-skeleton.tsx` |
| `/money/settings` | `app/(shell)/money/(tabs)/settings/page.tsx` | `components/money-workspace-settings.tsx`, `components/money-settings/*` | `components/money-tab-content-fallback.tsx` |
| `/settings` | `app/(shell)/settings/page.tsx` | `components/settings/settings-client-layout.tsx`, `components/theme-settings.tsx` | `app/(shell)/settings/loading.tsx` |

## Theme, Shell & Primitives

- **Tokens & Presets (`app/globals.css`):** Uses Tailwind CSS v4 (`@import "tailwindcss";`, `@theme inline`). Currently defines one preset: `data-style="quiet"` (light `#fafafa`/`#ffffff` + teal `#0d9488`; dark `#171717`/`#1a1a1a` + teal `#2dd4bf`).
- **Theme Initialization (`lib/theme-init-script.ts`, `components/theme-provider.tsx`):** `workspace_theme` in `localStorage` (`system | light | dark`) + `document.documentElement.dataset.style = "quiet"`.
- **UI Primitives (`components/ui/`):** `button.tsx`, `card.tsx`, `input.tsx`, `select.tsx`, `badge.tsx`, `tag.tsx`, `tabs.tsx`, `popover.tsx`, `modal.tsx`, `skeleton.tsx`, `icon-swap.tsx`, `animated-number.tsx`.
- **Shell & Nav (`components/money-section-tabs.tsx`, `components/app-shell.tsx`):** Nested hamburger menu (`MoneyAppMenu`) + `PageHeading` on Money/Settings routes.
- **Charting:** `@visx/*` v4.0 (`@visx/responsive`, `@visx/shape`, `@visx/scale`, `@visx/group`) + `lib/theme-chart-palette.ts`.

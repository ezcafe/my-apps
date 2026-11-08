# Analysis

**Result:** done

## Context

**What:** Session-only “details” progressive disclosure on three Money surfaces so default views feel lighter. Hide the ideation rarely-used list when details are off; keep the complement. Toggle defaults **off** every visit — no persistence, storage, or API.

**Surfaces → live owners**

| Route | Owner | Rarely used (hide until details on) | Always visible (complement) |
|-------|--------|--------------------------------------|-----------------------------|
| `/money` | `MoneyTransactionsPage` (`app/(shell)/money/(tabs)/page.tsx` → preset spending + `showSummaryStats`) | `AnalyticsFiltersBar`; Savings rate KPI (`AnalyticsStats` card id `savings` via `MoneyLedgerSummaryStats` / `AnalyticsStats`) | Period chip; Income / Expenses / Net KPIs; trend chart (if preset); transactions table |
| `/money/new` | `MoneyTransactionForm` (`mode="transaction"`) | `MoneyDateQuickPick` (Date); Notes `Field`/`Textarea`; Category/Account chips **beyond top 2** (today `QUICK_PICK_N = 5` in `lib/money-usage-quick-pick.ts` + `MoneyUsageQuickPick` / `MoneyCategoryField`) | Amount/kind and other form controls; Category/Account as **top 2 + Other picker** |
| `/money/insights` | `AnalyticsDashboard` | `AnalyticsFiltersBar`; Savings rate KPI; `IncomeVsExpenseCard` (“Income vs expenses”); `NetCumulativeFlowCard` (default title “How does net balance change over time?”) | Period chip; remaining KPIs; Spend-by-category hero; existing “more insights” teasers / expanded charts when that path is used |

**Existing disclosure (do not confuse with this feature)**

- **Form:** `showMoreDetails` (`useState`, default false except recurrence) — one-way “Notes & extras” that currently keeps **Notes always visible** (comment: Write-B / remount safety) and gates Merchant/Tags.
- **Insights:** `moreInsights` = `?more=1` **or** in-memory store (`subscribeMoneyInsightsMore`) — expands secondary charts (budget, sankey, etc.), **not** the hide list above. Persists in URL once expanded.

**Proposed Has (unchanged unless Grill discovers need):** UI=yes · API=no · DB=no · auth/PII/schema=no.

## Risks

- **CLS / skeleton parity:** Hiding filter bar, one KPI card, and two hero charts changes layout. Must update `MoneyAnalyticsFiltersBarSkeleton`, `AnalyticsStatsSkeleton`, `MoneyAnalyticsPageSkeleton`, form skeletons, and hero grid classes (`ANALYTICS_HERO_*` in `analytics-chart-layout.ts`) in the same change.
- **Filter UX when bar hidden:** Applied filters still drive queries; period chip still shows range/active filters. Users cannot edit filters until details on — intentional if Grill locks it.
- **Form conflict:** Ideation hides Notes; current form intentionally never hides Notes. Design must pick one path (honor ideation vs keep Write-B carve).
- **Chip count:** Top-2 is a product change vs today’s N=5; picker must remain when selection is outside top 2.
- **Two toggles on Insights:** New details vs existing `?more=` — risk of confusion if labels/placement collide.
- **Anti-goal:** Do not hide primary CTAs, nav, or Spend hero; do not persist preference.

## Open questions

1. Shared details control chrome vs per-surface reuse of existing disclosure flags?
2. Form: merge Date/Notes/(optional Merchant/Tags) under the new details flag vs keep parallel “Notes & extras”?
3. Insights hero: expand Spend full-width when side cards hidden?
4. Details-off Category/Account: hard-cap chips at 2 + picker only while details off?

(These feed Grill Round 1.)

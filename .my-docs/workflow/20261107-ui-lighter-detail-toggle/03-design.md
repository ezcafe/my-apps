# Design: Money UI — lighter detail toggle

**Result:** done

**Mode:** simple · profile lite  
**Has UI / API / DB / auth/PII/schema:** yes | no | no | no

**Amend (Gate B settle gen 1 / design-backloop):** User fold-in — (1) `/money/new` also hide “Exclude from Insights and budget” + “Repeat this transaction” behind the same flag; (2) reinforce `/money/insights` Spend-by-category always on when details off (Income vs expenses + net details-on only; live wiring verified); (3) control labels → “Show more information” / “Hide more information”. Option A kept.

**Amend (Gate B settle gen 2 / design-backloop):** Move “Show more information” / “Hide more information” from page body (after period chip / form grid) into the Money **page header** actions row via `MoneySectionTabs` `PageHeading`. Order: primary CTA first when present (`Add transaction` on `/money`), then the details toggle. `/money/insights` and `/money/new` have no Add-transaction CTA (`moneySectionPrimaryCta` returns null) → toggle alone in header actions. Drop body/form toggle + body skeleton ghosts; keep session flag, hide lists, and labels. Option A kept.

**Amend (Gate B settle gen 3 / design-backloop):** User fold-in — details-off **Spend by category** looks cut off; it must be **full width and full hero height** by default, matching the triad Spend footprint (2×280px = 560px). Root cause: `ANALYTICS_HERO_SPEND_ONLY_GRID` has no tall `lg:grid-rows` track, while triad Spend spans `lg:grid-rows-[280px_280px]`; live + skeleton also pass `CHART_CARD_HEIGHT_TALL` (360px max) with FILL, so Spend clips short of the triad footprint. Details-on triad layout unchanged. Option A (Decision 1) kept; Decision 2 pick = Option A (grid row + fill).

## Decision 1: how to wire session “details” across three surfaces

### Option A — Shared session flag + surface hide props (recommended)

**What it is:** Add one session-only `showDetails` (default `false`) per page mount — tiny hook or local `useState` — with a shared “Show more information” / “Hide more information” control (ghost `Button` or Switch). Register that control into Money page-header actions (not body). Pass `showDetails` into owners so each surface hides its Grill hide-list and adjusts chips / hero layout. On `/money/new`, **replace** the form’s one-way `showMoreDetails` (“Notes & extras”) with this same flag so Date, Notes, Merchant, Tags, Exclude, and Repeat share one disclosure. Keep insights `?more=` / `subscribeMoneyInsightsMore` unchanged and orthogonal.

**Example:**

```tsx
const [showDetails, setShowDetails] = useState(false);
const setHeaderActions = useHeaderActionsSetter();

useLayoutEffect(() => {
  if (!setHeaderActions) return;
  setHeaderActions(
    <MoneyDetailsToggle showDetails={showDetails} onToggle={setShowDetails} />,
  );
  return () => setHeaderActions(null);
}, [setHeaderActions, showDetails]);

// MoneySectionTabs PageHeading actions row (CTA then registered actions)
actions={
  <>
    {cta ? <AddTransactionCtaLink … /> : null}
    {headerActions}
  </>
}

// /money + /money/insights — body has no toggle
{showDetails ? <AnalyticsFiltersBar … /> : null}

// control copy (in header)
{showDetails ? "Hide more information" : "Show more information"}

// /money/new — one flag for Date/Notes/Merchant/Tags/Exclude/Repeat
{showDetails ? <MoneyDateQuickPick … /> : null}
{showDetails ? <NotesField … /> : null}
{showDetails ? <MerchantAndTags … /> : null}
{showDetails ? <ExcludeAndRepeat … /> : null}
<MoneyUsageQuickPick n={showDetails ? QUICK_PICK_N : 2} … />
```

**Pros:** Matches all four Grill Round 1 picks + amend hide list; one mental model; no URL/localStorage; form loses competing “Notes & extras”; chip N and Insights hero stay product-clear; toggle sits with primary page actions (CTA first when present).

**Cons:** Touches form paths that currently assume Notes always visible (Write-B remount comment); needs careful default-date when Date is hidden; skeletons must drop body toggle ghosts; `MoneySectionTabs` must compose CTA **and** `useAppHeaderActions` (today CTA-only; loans family still prefers actions over CTA).

### Option B — Keep form `showMoreDetails` + add a separate analytics-only toggle

**What it is:** Add “Show more information” only on `/money` and `/money/insights` for filter bar / savings / hero sides. Leave `/money/new` on today’s `showMoreDetails` (Notes always visible; Merchant/Tags behind the old control). Optionally leave chip N at 5 always.

**Example:** Analytics pages get `showDetails`; form keeps:

```tsx
const [showMoreDetails, setShowMoreDetails] = useState(isRecurrenceMode);
// Notes always rendered; Merchant/Tags gated by showMoreDetails
```

**Pros:** Smaller form diff; preserves Write-B Notes-always-visible carve without re-test.

**Cons:** Fights ideation + Grill Q2/Q4 (Notes stay visible; two disclosure models; chips stay dense); users see inconsistent “details” meaning across Money; misses amend Exclude/Repeat hide.

## Tradeoffs (Decision 1)

| Factor | Option A | Option B |
|--------|----------|----------|
| Cost / time | Medium (3 surfaces + form merge + skeletons) | Low–medium (analytics only) |
| Complexity | One flag semantics; form rewrite of extras | Two disclosure systems |
| Usability | Lighter default everywhere agreed | Form stays dense; labels diverge |
| Failure / CLS | Must ship skeleton parity with live hides | Smaller CLS surface, wrong product |

## Recommendation (Decision 1)

**Pick Option A — shared session flag + surface hide props.** Grill Round 1 accepted all four recommendations; amend extends the form hide list; Option B reopens settled Notes/chip decisions.

## Decision 2: details-off Spend hero height (settle-gen 3)

### Option A — Tall spend-only grid row + FILL height (recommended)

**What it is:** Keep full-width spend-only hero. Give `ANALYTICS_HERO_SPEND_ONLY_GRID` an explicit large-row track equal to triad Spend footprint: `lg:grid-rows-[560px]` (or `lg:grid-rows-[280px_280px]` with Spend spanning both — prefer one 560px track for a single full-width cell). Details-off `SpendByCategoryCard` `heightClass` **fills that row** via `CHART_CARD_HEIGHT_FILL` (and/or a dedicated fill-only class) — **do not** keep `CHART_CARD_HEIGHT_TALL`’s 360px max on the details-off path (that clips below 560). Live + spend-only skeleton use the same grid + heightClass. Details-on triad (`ANALYTICS_HERO_ROW_GRID` + `ANALYTICS_HERO_SPEND_CLASS` + current side heights) stays as today.

**Example:**

```ts
// analytics-chart-layout.ts
export const ANALYTICS_HERO_SPEND_ONLY_GRID =
  "col-span-2 grid min-w-0 grid-cols-1 gap-3 md:col-span-6 lg:col-span-12 lg:grid-rows-[560px]";

// analytics-dashboard.tsx (details off)
heightClass={CHART_CARD_HEIGHT_FILL} // fills 560px row; no TALL max-h clip
// details on — unchanged
heightClass={cn(CHART_CARD_HEIGHT_TALL, CHART_CARD_HEIGHT_FILL)}
```

**Pros:** Matches user “full by default”; footprint equals triad Spend (2×280); same FILL pattern as triad row-span; skeleton parity is one token swap; no new fixed card token unless needed for mobile single-col.

**Cons:** Mobile/single-col still needs a sensible min height (FILL alone can collapse without a row track below `lg` — keep a non-clipping min or existing mobile height behavior, but never cap at 360 when the intent is full triad footprint on `lg`).

### Option B — Fixed 560px card height token without grid row

**What it is:** Leave `ANALYTICS_HERO_SPEND_ONLY_GRID` without `lg:grid-rows`. Add e.g. `CHART_CARD_HEIGHT_HERO_FULL = "h-[560px] min-h-[560px] max-h-[560px]"` and pass that as details-off `heightClass` (live + skeleton).

**Example:**

```ts
export const CHART_CARD_HEIGHT_HERO_FULL =
  "h-[560px] min-h-[560px] max-h-[560px]";
// details off
heightClass={CHART_CARD_HEIGHT_HERO_FULL}
```

**Pros:** Very local change on the card; easy to assert in unit/source.

**Cons:** Duplicates triad footprint as a second absolute size; grid and card can drift; fights the existing FILL-into-grid-row pattern used by triad / more-flow rows.

## Tradeoffs (Decision 2)

| Factor | Option A | Option B |
|--------|----------|----------|
| Cost / time | Small (layout token + heightClass + skeleton) | Small (new height token + call sites) |
| Complexity | One source of truth: grid row = triad 2×280 | Card pixel height parallel to grid |
| Usability | Full-width + full triad height when details off | Same visual if 560 stays in sync |
| Failure / CLS | Skeleton must mirror grid + fill | Skeleton must mirror fixed 560 |

## Recommendation (Decision 2)

**Pick Option A — `lg:grid-rows-[560px]` on spend-only grid + FILL heightClass (no TALL max-h on details-off).** Matches triad Spend footprint and existing FILL-into-row pattern; Option B duplicates absolute height next to the triad grid.

## Chosen design (Grill closed + amend)

**Option A (Decision 1)** — shared session `showDetails` (default off), independent of `?more=`, form merge (incl. Exclude + Repeat), Insights spend full-width when details off, chips N=2 off / N=5 on, labels “Show more information” / “Hide more information”, control in **page header** actions (CTA then toggle when CTA present).

**Option A (Decision 2 / settle-gen 3)** — details-off Spend-by-category is full width **and** full hero height matching triad Spend footprint (`ANALYTICS_HERO_SPEND_ONLY_GRID` → `lg:grid-rows-[560px]`; details-off `heightClass` fills that row without `CHART_CARD_HEIGHT_TALL` clip); details-on triad unchanged.

## Locked picks

| Topic | Pick |
|-------|------|
| Control | Session `useState` / tiny hook per mount; **“Show more information” / “Hide more information”**; no URL, localStorage, cookies, API |
| Placement | Money **page header** actions via `MoneySectionTabs` `PageHeading` — **not** body after period chip, **not** inside form grid |
| Header order | Compose **CTA then header actions** in one row. `/money`: Add transaction → Show more information. `/money/insights` + `/money/new`: no Add-transaction CTA (`moneySectionPrimaryCta` null) → Show more information alone |
| Header wiring | Pages that own `showDetails` register `MoneyDetailsToggle` with `useHeaderActionsSetter` (small hook ok); clear on unmount. Extend `MoneySectionTabs` to read `useAppHeaderActions` and render CTA + actions together (do **not** replace CTA when actions set) |
| `/money` hide | `AnalyticsFiltersBar`; Savings KPI (`savings`) |
| `/money` keep | Period chip; Income / Expenses / Net; trend (if preset); transactions table |
| `/money/new` hide | Date; Notes; Merchant; Tags; **Exclude from Insights and budget**; **Repeat this transaction** (+ recurrence schedule UI when that checkbox would show); Category/Account chips beyond top 2 |
| `/money/new` keep | Amount/kind and other form controls; top 2 chips + Other picker; Date value still defaults to today when hidden; Exclude/Repeat values keep safe defaults when hidden (`false` / off) |
| Form disclosure | Drop always-visible Notes + separate “Notes & extras”; one details flag; **remove** in-form `MoneyDetailsToggle` placement |
| Recurrence carve | Recurrence **edit** mode may still default the flag **on** (`useMoneyDetailsDisclosure(isRecurrenceMode)`) so schedule stays reachable; transaction create defaults off |
| `/money/insights` hide | Filter bar; Savings KPI; `IncomeVsExpenseCard`; `NetCumulativeFlowCard` |
| `/money/insights` keep | Period chip; remaining KPIs; **Spend-by-category always visible** (full-width **and** full triad-height hero when details off); more-insights teasers/expand as today |
| Insights hero | Details off → Spend-by-category full width + full hero height matching triad Spend footprint (2×280px = 560px): `ANALYTICS_HERO_SPEND_ONLY_GRID` includes `lg:grid-rows-[560px]` (or equivalent); details-off `heightClass` fills that row (`CHART_CARD_HEIGHT_FILL` / no `CHART_CARD_HEIGHT_TALL` max-h clip); details on → triad (spend + Income vs expenses + net) unchanged; update live + spend-only skeleton same change |
| Live verify (amend gen3) | Root cause confirmed in live: `ANALYTICS_HERO_SPEND_ONLY_GRID` lacks tall row; details-off Spend uses `CHART_CARD_HEIGHT_TALL` + FILL → looks cut off vs triad ~560px. **gen3 rebuild unpaid** — grid row + fill height + skeleton parity |
| Live verify (amend gen1) | `analytics-dashboard.tsx`: `SpendByCategoryCard` always mounts; `IncomeVsExpenseCard` + `NetCumulativeFlowCard` gated by `showDetails`; spend class swaps — **matches** product lock. Live still places toggle in body — **gen2 rebuild unpaid** moves it to header |
| `?more=` | Orthogonal — teasers/expand unchanged |
| Chips | Details off → `n=2` + picker; details on → `QUICK_PICK_N` (5) |
| Filters when bar hidden | Keep applied query; period chip still shows range/active filters; no filter edits until details on |
| Selection outside top 2 | Stays selected; Other picker reflects it; chip row still only top 2 |
| Remount | Always start details off (except recurrence edit carve above); header actions clear on unmount |
| API / DB / auth | No changes |

## System design

### Overview

- **What it is:** Client-only progressive disclosure on three Money surfaces so the default visit feels lighter. Rarely used chrome and secondary charts sit behind one session toggle labeled “more information”, placed in the page header actions row.
- **Boundaries:** UI under `components/money-section-tabs.tsx` (header CTA + actions compose), `components/app-header-override.tsx` (`actions` / `useHeaderActionsSetter` / `useAppHeaderActions`), `components/money-transactions-page.tsx`, `components/money-transaction-form.tsx`, `components/analytics-dashboard.tsx`, quick-pick helpers (`lib/money-usage-quick-pick.ts`, `components/money-usage-quick-pick.tsx` / multi variant), stats (`components/analytics-stats.tsx`), disclosure (`components/money-details-disclosure.tsx`), hero layout (`components/analytics-chart-layout.ts`), and matching skeletons (`components/money-analytics-skeleton.tsx`, `components/money-dashboard-skeleton.tsx`, form/page `loading.tsx` / Suspense fallbacks).
- **Data flow:** Unchanged queries and filters. Hiding the filter bar does not clear query params; period chip remains the range/active-filter signal. Details pages register header actions while mounted; unmount clears the slot.
- **Consistency & failure:** Empty/error paths for charts and tables stay; Date hidden still submits today’s default; Exclude/Repeat hidden keep off defaults; chip Other path covers selections outside the visible top N.
- **Why this shape:** Ideation hide lists + Grill Round 1 (shared flag, form merge, spend-only hero, chip N=2/5) + user amend (Exclude/Repeat hide; Spend reinforce; label copy; header placement after Add transaction; details-off Spend full triad-height footprint).
- **Anti-patterns:** Persisting preference; tying details to `?more=`; hiding Spend / primary CTAs / nav; leaving empty hero side slots when side cards are hidden; details-off Spend shorter than triad Spend footprint (missing `lg:grid-rows-[560px]` or TALL 360 max clipping FILL); skeleton order/height that does not mirror live; leaving Exclude/Repeat visible when details off on transaction create; leaving body/form toggle when header owns the control; replacing CTA with actions instead of composing CTA then actions.

### Control + state

1. **Session only** — `useState(false)` (or `useMoneyDetailsDisclosure()` wrapping the same) on each page/dashboard/form mount. No shared cross-route store required for this pass (each visit starts off, except recurrence edit default-on carve).
2. **Chrome** — Accessible toggle/button with labels **“Show more information”** / **“Hide more information”**; design-system `Button` ghost or Switch; `fx-press` / property-specific transitions only. Internal state name may stay `showDetails`.
3. **Header registration** — Owning surface calls `useHeaderActionsSetter` and mounts `MoneyDetailsToggle` into the shared header actions slot (pattern like `loan-detail-options-menu.tsx`). `MoneySectionTabs` renders `PageHeading` `actions` as: optional pathname CTA (`resolved.cta` / override) **then** `useAppHeaderActions()`. Prefer a flex row with gap; do not hide CTA when actions are set.
4. **Insights orthogonality** — Existing more-insights URL/store path stays; details does not set or clear `?more=`.

### Per-surface behavior

| Surface | Details off | Details on |
|---------|-------------|------------|
| `/money` | No filter bar; no savings KPI; rest of spending ledger UI | Full filter bar + savings KPI |
| `/money/new` | No Date/Notes/Merchant/Tags/Exclude/Repeat UI; chips `n=2` + Other | Date + Notes + Merchant + Tags + Exclude + Repeat; chips `n=QUICK_PICK_N` |
| `/money/insights` | No filter bar; no savings; no Income vs expenses; no net cumulative; **Spend-by-category full-width + full triad-height hero (always shown)**; more-insights as today | Restore filter bar, savings, side hero charts (triad tokens), chip density N/A |

### Chips

- Prefer a prop on `MoneyUsageQuickPick` / multi variant: `n?: number` defaulting to `QUICK_PICK_N`, pass `2` when details off.
- Reuse `topUsageItems(items, n)`, `shouldShowOtherChip`, `isOtherSelection`, `otherChipLabel` with the same `n`.
- Do not change global `QUICK_PICK_N` default for loan/other call sites unless they opt in.

### Insights hero layout

- Details **on**: keep current triad (`ANALYTICS_HERO_ROW_GRID` + spend + two sides). Do not change triad row tracks or side card heights for this amend.
- Details **off**: render Spend only at **full hero width and full hero height**:
  - Grid: `ANALYTICS_HERO_SPEND_ONLY_GRID` must include a tall large-screen row equal to triad Spend footprint — `lg:grid-rows-[560px]` (2×280 from `lg:grid-rows-[280px_280px]`).
  - Card class: `ANALYTICS_HERO_SPEND_FULL_CLASS` (full width; no empty side slots).
  - Height: details-off `heightClass` **fills** that row (`CHART_CARD_HEIGHT_FILL` or equivalent). **Do not** apply `CHART_CARD_HEIGHT_TALL` (360px max) on the details-off path — that is the clip root cause.
  - Skeleton: spend-only variant mirrors the same grid + fill heightClass (zero CLS).
- **Product lock:** Spend-by-category is never gated by `showDetails` (only layout/height class changes).
- **Anti-pattern:** full-width spend-only grid without a tall row track while claiming “full” height; TALL+FILL on a grid with no row size (Spend looks shorter than triad Spend).

### Skeleton parity (mandatory)

Mirror live order/visibility for:

- `MoneyAnalyticsFiltersBarSkeleton` — omit when details off (loading defaults to details-off shape).
- `AnalyticsStatsSkeleton` — omit savings slot when details off.
- Insights charts skeleton — spend-only vs triad matching details-off default.
- Form / `/money/new` loading — Date/Notes/extras/Exclude/Repeat absent in default skeleton; chip row shows two + Other density.
- **Drop body “Show more information” ghosts** from ledger / insights / form / bootstrap content skeletons (`money-dashboard-skeleton`, `money-analytics-skeleton`, form loading). Prefer no CLS in the content stack.
- Header chrome skeleton (`MoneySectionChromeSkeleton`) may stay as-is unless CTA+actions need an explicit slot; do not reintroduce a body toggle placeholder for CLS of a control that now lives in the header.
- Radii: outer `rounded-[var(--radius-md)]`, nested `rounded-[var(--radius-sm)]`.

### Contracts

- **API:** N/A  
- **Database:** N/A  

### Design patterns

1. **Progressive disclosure** — one reversible session control; default light.  
2. **Complement rule** — hide only the Grill + amend hide list; no extra carve-outs.  
3. **Skeleton mirrors live** — same order, grid, radii; zero CLS.  
4. **Orthogonal disclosure** — details ≠ more-insights.

### Sequence (session toggle)

```mermaid
sequenceDiagram
  participant User
  participant Header as MoneySectionTabs
  participant Page as Money surface
  participant UI as Hide-list / chips / hero

  User->>Page: Visit (mount)
  Page->>Header: register MoneyDetailsToggle (actions)
  Header-->>User: CTA (if any) then Show more information
  Page->>UI: showDetails=false (default)
  UI-->>User: Light layout (hide list off; Spend still on insights)
  User->>Header: Show more information
  Page->>UI: showDetails=true
  UI-->>User: Full hide list + N=5 chips / triad hero
  User->>Page: Leave / remount
  Page->>Header: clear header actions
  Page->>UI: showDetails=false again
```

## Proposed Has (for parent card)

- Has UI: yes
- Has API: no
- Has DB: no
- Has auth/PII/schema: no

(Unchanged from ideation / analysis.)

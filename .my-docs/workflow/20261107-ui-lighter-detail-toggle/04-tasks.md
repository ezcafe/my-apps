# Tasks: ui-lighter-detail-toggle

**TDD:** Red first per task. Grill closed → Design Option A (shared session details flag).  
**Amend (settle-gen 1):** Exclude + Repeat behind flag on `/money/new`; reinforce Insights Spend always on; labels “Show more information” / “Hide more information”.  
**Amend (settle-gen 2):** Move toggle into Money page-header actions (CTA then Show more information); drop body/form placement + body skeleton ghosts.  
**Amend (settle-gen 3):** Details-off Spend-by-category full width **and** full hero height (= triad Spend footprint 2×280px / 560px). Task 4 / Task 7 height boxes paid at Build verify-pass settle-gen 3.

## Task 1 — Quick-pick `n` prop (S)

**Acceptance:**
- `MoneyUsageQuickPick` (and multi variant if used on `/money/new`) accept `n?: number` defaulting to `QUICK_PICK_N`
- `topUsageItems` / Other helpers use the passed `n`
- Call sites that omit `n` stay at 5 (no loan/other regressions)

**TDD (red first):**
- [x] Unit: `topUsageItems(items, 2)` returns length ≤ 2; Other helpers honor `n=2`
- [x] Unit: with `n=2`, `isOtherSelection` / `otherChipLabel` treat an id outside the top 2 as Other (selection stays via Other)
- [x] Unit: `shouldShowOtherChip({ itemCount: 3, n: 2 })` is true (overflow at compact N)
- [x] Unit/source: quick-pick component(s) (incl. multi variant if used on `/money/new`) forward `n` into `topUsageItems` / `shouldShowOtherChip` / `isOtherSelection` / `otherChipLabel`
- [x] Unit/source: default path still uses `QUICK_PICK_N` when `n` omitted (loan/other call sites unchanged)

## Task 2 — Shared details control + `/money` hide list (M)

**Acceptance:**
- Session `showDetails` default `false` on `/money` (transactions spending path)
- Show/Hide **more information** control in **page header** actions (after Add transaction when CTA present) — copy: “Show more information” / “Hide more information”; **not** in page body after period chip
- Details off: no `AnalyticsFiltersBar`; Savings KPI hidden; period chip + Income/Expenses/Net + trend + table remain
- Details on: filter bar + savings restore
- Applied filters stay in query when bar hidden; remount resets details off
- Content skeletons / loading match details-off default (no filter bar; no savings slot; **no** body “Show more information” ghost)

**TDD:**
- [x] Unit/component: default render omits filter bar region and savings card id
- [x] Unit/component: toggling details on shows filter bar + savings
- [x] Unit/component or unit: with filters already in query and details off, filter bar stays unmounted and query/params are unchanged (no clear-on-hide)
- [x] Unit/source: skeleton / loading for money transactions with `showSummaryStats` mirrors live hide order (filter/savings)
- [x] E2E (if fixture): `/money` starts light; Show more information reveals filters — else document skip; unit covers wiring
- [x] Unit/source or component: `MoneyDetailsToggle` (and any remaining label hard-codes) show “Show more information” when off and “Hide more information” when on — not “Show details” / “Hide details”
- [x] Unit/source: `/money` registers details toggle into header actions (`useHeaderActionsSetter` / equivalent); page body does **not** render `MoneyDetailsToggle` after period chip
- [x] Unit/source: ledger / bootstrap content skeletons omit body “Show more information” ghost (header chrome may stay as-is)

## Task 3 — `/money/new` form merge + chip density (M)

**Acceptance:**
- One details flag replaces `showMoreDetails` for transaction mode (recurrence may keep denser default if already true — do not break recurrence; prefer same control semantics)
- Details off: hide Date UI, Notes, Merchant, Tags, **Exclude from Insights and budget**, **Repeat this transaction** (and recurrence schedule UI tied to that control); chips `n=2` + Other; Date value still defaults to today; Exclude/Repeat stay at safe off defaults when hidden
- Details on: Date + Notes + Merchant + Tags + Exclude + Repeat; chips `n=QUICK_PICK_N`
- Drop always-visible Notes rule
- Selection outside top 2 remains; Other reflects it
- Form skeleton / loading matches details-off density (no Exclude/Repeat blocks; **no** in-form / body toggle ghost)
- Details toggle lives in page header actions (alone — no Add transaction CTA on `/money/new`); form grid does **not** host `MoneyDetailsToggle`

**TDD:**
- [x] Unit/component: default transaction form does not show Date/Notes/Merchant/Tags controls
- [x] Unit/component: details on shows Date + Notes + Merchant + Tags
- [x] Unit/component or unit: chips use `n=2` when details off and `QUICK_PICK_N` when on
- [x] Unit: hidden Date still contributes today’s default on submit/build payload
- [x] Unit/source: skeleton parity for new-transaction loading (no Date/Notes extras; two-chip density)
- [x] Unit/component: default transaction form does not show “Exclude from Insights and budget” or “Repeat this transaction” controls
- [x] Unit/component: details on shows Exclude + Repeat controls
- [x] Unit/source: form skeleton / loading omits Exclude + Repeat when details-off default
- [x] Unit/source: form/page registers details toggle into header actions; form markup has no in-grid `MoneyDetailsToggle`
- [x] Unit/source: form / `/money/new` loading omits body “Show more information” ghost

## Task 4 — `/money/insights` hide list + spend-only hero (M)

**Acceptance:**
- Same session details control in **page header** actions with “Show more information” / “Hide more information” (alone — `moneySectionPrimaryCta("/money/insights")` is null); **not** after period chip in body
- Details off: no filter bar; no savings KPI; no `IncomeVsExpenseCard`; no `NetCumulativeFlowCard`; **Spend-by-category always visible** at **full-width and full hero height** matching triad Spend footprint (2×280px = 560px)
- Details on: restore filter bar, savings, side hero charts (current triad); Spend remains visible; triad layout/heights unchanged
- `?more=` / more-insights teasers and expand path unchanged and independent
- Details off + `?more=1`: side hero charts still hidden by details; more block follows existing more path; Spend still shown full width + full height
- Update `ANALYTICS_HERO_*` usage / any full-width helper + charts skeleton in same change
- Insights content skeleton drops body toggle ghost
- **Settle-gen 3:** `ANALYTICS_HERO_SPEND_ONLY_GRID` includes `lg:grid-rows-[560px]` (or equivalent); details-off Spend `heightClass` fills that row (FILL / no `CHART_CARD_HEIGHT_TALL` max-h clip); spend-only skeleton mirrors grid + height

**TDD:**
- [x] Unit/component: default insights omits filter bar, savings, income-vs-expense, net cumulative
- [x] Unit/source: details-off Spend wrapper is full-width (no empty `ANALYTICS_HERO_SIDE_CLASS` slots)
- [x] Unit/component: details on restores side cards / triad classes
- [x] Unit/source: more-insights path not gated by `showDetails` (orthogonal)
- [x] Unit/component or unit: details off + more open (`?more=1` / store): side hero cards still omitted; more block still follows existing more path
- [x] Unit/source: insights skeleton / `loading.tsx` default = spend-only + no filter/savings slots
- [x] Unit/source or component: `SpendByCategoryCard` (or spend hero) mounts when `showDetails` is false — not gated by the details flag (Income vs expenses + net stay gated)
- [x] Unit/source: insights registers details toggle into header actions; dashboard body does **not** place `MoneyDetailsToggle` after period chip
- [x] Unit/source: insights / analytics content skeleton omits body “Show more information” ghost
- [x] Unit/source: `ANALYTICS_HERO_SPEND_ONLY_GRID` includes `lg:grid-rows-[560px]` (or equivalent 2×280 triad Spend footprint)
- [x] Unit/source: details-off Spend `heightClass` fills the spend-only row (uses FILL / fill-only; does **not** apply `CHART_CARD_HEIGHT_TALL` max-h clip on the details-off path)
- [x] Unit/source: details-on triad still uses `ANALYTICS_HERO_ROW_GRID` / current spend + side height classes (no regression to triad)
- [x] Unit/source: spend-only skeleton uses the same `ANALYTICS_HERO_SPEND_ONLY_GRID` + fill `heightClass` as live details-off (parity / zero CLS)

## Task 5 — Header actions compose CTA + details (S) — unpaid (settle-gen 2)

**Acceptance:**
- `MoneySectionTabs` `PageHeading` `actions` render **CTA then** `useAppHeaderActions()` in one row (Add transaction first when `moneySectionPrimaryCta` / override CTA present)
- When CTA is null (`/money/insights`, `/money/new`), header actions alone still render (Show more information)
- Do not replace CTA when header actions are set (unlike loans family merge prefer-actions-over-CTA)
- Clear header actions on owning-page unmount; no stale toggle after leave
- Session flag, hide lists, and labels unchanged from prior locks

**TDD:**
- [x] Unit/source: `MoneySectionTabs` composes CTA link + `useAppHeaderActions` (both can appear; CTA precedes actions)
- [x] Unit/source or component: with CTA present and actions registered, actions markup order is Add transaction then Show more information
- [x] Unit/source: on routes where `moneySectionPrimaryCta` is null, registered details toggle still appears in header actions
- [x] Unit/source or component: unmount / leave clears header actions (no orphan Show more information)

## Task 6 — Spot-check a11y / tokens / light-dark (S)

**Acceptance:**
- Control has accessible name (“Show more information” / “Hide more information”); keyboard operable in header
- Tokens only (no hard-coded hex); concentric radii; property-specific transitions if motion touched
- Light + dark: no CLS between loading and live for all three surfaces (content stack without body toggle ghost)
- Settle-gen 3: details-off Spend live vs spend-only skeleton share full-width + 560px-row fill footprint (no height CLS)

**TDD:**
- [x] Unit/source or component: details control accessible name matches “Show more information” / “Hide more information” (update prior Show/Hide details assertions)
- [x] Unit/source or component: header-hosted control keeps the same accessible names when registered via header actions
- [x] Manual verify checklist deferred to verify stage — Build bar = automated contracts green for unpaid Tasks 2–5 header items + Task 5 compose
- [ ] Manual verify checklist deferred to verify stage — details-off Spend looks full (not cut off at ~360) vs details-on triad Spend footprint; skeleton matches
  *(Build automated contracts paid via Task 4/7; visual light/dark height spot-check remains optional)*

## Task 7 — Insights spend-only full height (S) — paid (settle-gen 3 Build)

**Acceptance:**
- `ANALYTICS_HERO_SPEND_ONLY_GRID` gets `lg:grid-rows-[560px]` (or equivalent matching triad `280px_280px` Spend footprint)
- Details-off `SpendByCategoryCard` `heightClass` fills that row — FILL / fill-only; **no** `CHART_CARD_HEIGHT_TALL` on details-off path
- Details-on triad layout/heights unchanged
- `money-analytics-skeleton` spend-only variant mirrors live grid + heightClass
- Scope stays `/money/insights` hero only (no loan/investment/baby hero changes unless they already share the same spend-only constant and would regress)

**TDD:**
- [x] Unit/source: `ANALYTICS_HERO_SPEND_ONLY_GRID` string includes `lg:grid-rows-[560px]` (or documented equivalent)
- [x] Unit/source: `analytics-dashboard` details-off Spend path does not pass `CHART_CARD_HEIGHT_TALL` (fills spend-only row)
- [x] Unit/source: details-on Spend path still uses existing triad height wiring
- [x] Unit/source: spend-only skeleton `heightClass` / grid match live details-off (no TALL clip; same `ANALYTICS_HERO_SPEND_ONLY_GRID`)

## Task order

1 → 2 → 3 → 4 → 5 → 6 → 7  

(Chip `n` first; `/money` and form can proceed after 1; insights hero depends on layout/skeleton patterns from 2. Header compose (Task 5) can land with or just before surface registration updates in 2–4. Amend unpaid settle-gen 2: header placement + compose + drop body skeleton ghosts. Amend unpaid settle-gen 3: Task 4 height boxes + Task 7 spend-only full height.)

## Planned tests summary (for 04a / TDD review)

| Layer | Planned |
|-------|---------|
| Unit | `topUsageItems`/`n=2`; Other/`shouldShowOtherChip` at `n=2`; Date default when hidden; hero full-width class wiring; Spend mounts when details off |
| Unit/source | Quick-pick (+ multi) forwards `n`; money/insights/form skeletons match details-off **without** body toggle ghost; more-insights orthogonal; details-off+more sides stay hidden; toggle label copy; form skeleton omits Exclude/Repeat; `MoneySectionTabs` CTA+actions compose; surfaces register `useHeaderActionsSetter`; body/form omit `MoneyDetailsToggle`; **settle-gen 3:** `ANALYTICS_HERO_SPEND_ONLY_GRID` has `lg:grid-rows-[560px]`; details-off Spend fill height (no TALL); triad unchanged; spend-only skeleton parity |
| Component | Default hide lists on `/money`, form (incl. Exclude/Repeat), insights; toggle reveals; chip density; form extras merge; filters stay in query when bar hidden; label a11y; header order Add transaction → Show more information when CTA present |
| E2E | Prefer one path on `/money` if fixture exists (header control reveals filters); else unit covers wiring and e2e skip noted in task |

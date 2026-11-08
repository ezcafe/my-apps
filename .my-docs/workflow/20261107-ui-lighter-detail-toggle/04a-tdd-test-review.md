# TDD test plan review: ui-lighter-detail-toggle

**Result:** clean

**Round:** 4 (settle-gen 3 amend — Spend full-height details-off)  
**Updated:** 2026-11-08  
**Mode / profile:** simple · lite  
**Has UI / API / DB / auth/PII/schema:** yes | no | no | no

**planned tests present:** yes — `04-tasks.md` Tasks 1–7 + Planned tests summary (≥1 named cases), incl. settle-gen 3 unpaid boxes (Task 4 height + Task 7 spend-only full height + Task 6 manual height CLS).  
**clarity-check:** ok — tdd-review (parent)  
**Settle gen checked:** 3 (design-backloop; Design clean; Gate B not settled for gen:3)

## Planned / existing test cases reviewed

| Task | Scenario type | Test case | Covered? |
|------|---------------|-----------|----------|
| 1 | Real | `topUsageItems(items, 2)` length ≤ 2 | yes (paid) |
| 1 | Real / edge | Other helpers at `n=2`: `isOtherSelection` / `otherChipLabel` for id outside top 2 | yes (paid) |
| 1 | Edge | `shouldShowOtherChip({ itemCount: 3, n: 2 })` true | yes (paid) |
| 1 | Real (wiring) | Quick-pick (+ multi) forward `n` into helpers | yes (paid) |
| 1 | Regression | Omit `n` → `QUICK_PICK_N`; loan/other call sites unchanged | yes (paid) |
| 2 | Real | Default `/money` omits filter bar + savings card | yes (paid) |
| 2 | Real | Details on restores filter bar + savings | yes (paid) |
| 2 | Edge (Grill) | Filters already in query + details off → bar unmounted; query unchanged | yes (paid) |
| 2 | Real (CLS) | Transactions skeleton / loading mirrors details-off hide order | yes (paid) |
| 2 | Edge / e2e | `/money` light start + Show more information — skip OK if no fixture; unit covers | yes (paid) |
| 2 | Real (label) | Toggle + ledger copy = “Show more information” / “Hide more information” | yes (paid) |
| 2 | Real (gen2) | `/money` registers toggle via `useHeaderActionsSetter`; body does **not** render `MoneyDetailsToggle` after period chip | yes (paid Build gen2) |
| 2 | Real (CLS gen2) | Ledger / bootstrap content skeletons omit body “Show more information” ghost | yes (paid Build gen2) |
| 3 | Real | Default transaction form hides Date / Notes / Merchant / Tags | yes (paid) |
| 3 | Real | Details on shows Date + Notes + Merchant + Tags | yes (paid) |
| 3 | Real | Chips `n=2` off / `QUICK_PICK_N` on | yes (paid) |
| 3 | Edge | Hidden Date still contributes today’s default on submit/payload | yes (paid) |
| 3 | Real (CLS) | New-transaction skeleton: no Date/Notes extras; two-chip density | yes (paid) |
| 3 | Real | Default form hides Exclude + Repeat; details on shows them; skeleton omits | yes (paid) |
| 3 | Real (gen2) | Form/page registers toggle into header actions; form markup has no in-grid `MoneyDetailsToggle` | yes (paid Build gen2) |
| 3 | Real (CLS gen2) | Form / `/money/new` loading omits body “Show more information” ghost | yes (paid Build gen2) |
| 4 | Real | Default insights omits filter bar, savings, income-vs-expense, net cumulative | yes (paid) |
| 4 | Real (anti-pattern) | Details-off Spend full-width (no empty side slots) | yes (paid) |
| 4 | Real | Details on restores side cards / triad | yes (paid) |
| 4 | Edge (Grill) | More-insights path not gated by `showDetails` | yes (paid) |
| 4 | Edge (Grill) | Details off + more open: sides still omitted; more block follows more path | yes (paid) |
| 4 | Real (CLS) | Insights skeleton / `loading.tsx` = spend-only + no filter/savings | yes (paid) |
| 4 | Real | `SpendByCategoryCard` mounts when `showDetails` is false | yes (paid) |
| 4 | Real (gen2) | Insights registers toggle into header actions; body does **not** place `MoneyDetailsToggle` after period chip | yes (paid Build gen2) |
| 4 | Real (CLS gen2) | Insights / analytics content skeleton omits body “Show more information” ghost | yes (paid Build gen2) |
| 4 | Real (gen3) | `ANALYTICS_HERO_SPEND_ONLY_GRID` includes `lg:grid-rows-[560px]` (or equivalent 2×280 triad Spend footprint) | yes — unpaid Build box |
| 4 | Real (gen3) | Details-off Spend `heightClass` fills spend-only row (FILL / fill-only; **no** `CHART_CARD_HEIGHT_TALL` max-h clip) | yes — unpaid Build box |
| 4 | Regression (gen3) | Details-on triad still uses `ANALYTICS_HERO_ROW_GRID` / current spend + side height classes | yes — unpaid Build box |
| 4 | Real (CLS gen3) | Spend-only skeleton uses same `ANALYTICS_HERO_SPEND_ONLY_GRID` + fill `heightClass` as live details-off | yes — unpaid Build box |
| 5 | Real (gen2) | `MoneySectionTabs` composes CTA link + `useAppHeaderActions` (both can appear; CTA precedes) | yes (paid Build gen2) |
| 5 | Real (gen2) | With CTA + actions: markup order Add transaction then Show more information | yes (paid Build gen2) |
| 5 | Edge (gen2) | CTA-null routes (`/money/insights`, `/money/new`): registered details toggle still in header | yes (paid Build gen2) |
| 5 | Edge (gen2) | Unmount / leave clears header actions (no orphan Show more information) | yes (paid Build gen2) |
| 6 | Real (a11y) | Control accessible name = “Show more information” / “Hide more information” | yes (paid) |
| 6 | Real (a11y gen2) | Header-hosted control keeps the same accessible names when registered via header actions | yes (paid Build gen2) |
| 6 | Manual | Light/dark + tokens + CLS — deferred to verify; Build bar = unpaid Tasks 2–5 header + Task 5 compose | yes (lite OK / paid gen2) |
| 6 | Manual (gen3) | Details-off Spend looks full (not cut off at ~360) vs details-on triad Spend footprint; skeleton matches | yes — unpaid verify checklist |
| 7 | Real (gen3) | `ANALYTICS_HERO_SPEND_ONLY_GRID` string includes `lg:grid-rows-[560px]` (or documented equivalent) | yes — unpaid Build box |
| 7 | Real (gen3) | `analytics-dashboard` details-off Spend path does not pass `CHART_CARD_HEIGHT_TALL` (fills spend-only row) | yes — unpaid Build box |
| 7 | Regression (gen3) | Details-on Spend path still uses existing triad height wiring | yes — unpaid Build box |
| 7 | Real (CLS gen3) | Spend-only skeleton `heightClass` / grid match live details-off (no TALL clip; same `ANALYTICS_HERO_SPEND_ONLY_GRID`) | yes — unpaid Build box |

## Gaps closed this Round (Spend full-height amend)

| Prior / risk | Status |
|--------------|--------|
| Spend-only grid lacks tall `lg:grid-rows` while triad Spend is 2×280 | **Closed in plan** — Task 4 + Task 7 assert `lg:grid-rows-[560px]` (or equivalent) |
| Details-off `heightClass` still TALL+FILL → 360 max clips below triad footprint | **Closed in plan** — Task 4 + Task 7 assert FILL / no `CHART_CARD_HEIGHT_TALL` on details-off |
| Details-on triad height regression | **Closed in plan** — Task 4 + Task 7 triad unchanged boxes |
| Spend-only skeleton height CLS vs live | **Closed in plan** — Task 4 + Task 7 skeleton parity; Task 6 manual height checklist |
| Decision 2 Option B (fixed 560 card token) drift | **Out of plan** — Design locked Option A; tests assert grid row + FILL, not a parallel absolute height token |

## Gaps (must add before Gate B / Build)

None (blocking).

| Severity | Task | Missing scenario | Suggested test |
|----------|------|------------------|----------------|
| Enhancement | 7 | Explicit “other heroes (loan/investment/baby) unchanged unless they share `ANALYTICS_HERO_SPEND_ONLY_GRID`” | Optional — acceptance scope note; constant share is intentional if any |
| Enhancement | 4/7 | Below-`lg` / mobile min height (Design Option A cons) | Optional — keep non-clipping mobile behavior; Task 6 manual + Design anti-pattern already cover “never cap at 360 when claiming full triad on `lg`” |
| Nit | 4 vs 7 | Overlapping height boxes | OK — Task 7 is the focused unpaid task; Task 4 height boxes keep acceptance adjacent to insights hide list |
| Nit | 6 | Light/dark height CLS + visual “not cut off at ~360” | Manual at verify — not Build automated bar |

## Real scenarios checked

- **Happy path (gen 0–2 paid):** Default light hide lists; header toggle; chip density; Spend ungated full-width; Exclude/Repeat behind flag; label copy; CTA then Show more information.
- **Amend (gen 3):** Details-off Spend full width **and** full triad-height hero (`lg:grid-rows-[560px]` + FILL, no TALL); details-on triad unchanged; spend-only skeleton mirrors grid + heightClass.
- **Empty / loading:** Content skeletons default details-off; gen3 adds height parity for spend-only hero (zero CLS).

## Edge scenarios checked

- **Grill locked:** Filters persist; Other at `n=2`; details off + more open keeps sides hidden; `?more=` orthogonal.
- **Gen3:** Anti-pattern TALL+FILL without tall row (root cause) covered by negative assert (no TALL on details-off) + positive grid row token; triad regression locked.
- **API / DB / auth:** N/A — UI-only.

## Live spot-check (pre-rebuild — expected unpaid)

- `ANALYTICS_HERO_SPEND_ONLY_GRID` still has **no** tall `lg:grid-rows` → Task 4/7 grid boxes red until Build.
- Details-off live + spend-only skeleton still pass `CHART_CARD_HEIGHT_TALL` + FILL → height boxes red until Build (matches Design root cause / 03a live lag).
- Details-on triad heights unchanged in live — regression boxes must stay green after Build.
- Header placement + compose from gen2 remain paid; not reopened by gen3.

## Fix ask

None — **04a ok**. Settle-gen 3 unpaid Spend full-height cases already named in `04-tasks.md` (Task 4 height boxes + Task 7 + Task 6 manual); no further plan boxes required.

## Round notes

- Design clean (`03a` clean gen:3; Grill `frontier-empty`); Option A Decision 1 + Decision 2 (grid row + FILL) locks held.
- Do **not** Build this turn: Gate B not settled for gen:3; Notes `design-backloop` still set (parent clears after Gate B settle).
- After parent stamps Last stage: Prefer **gate-b** (Design clean ∧ **04a ok** ∧ Gate B settle gen 3 unsettled) — parent-inline; clear→`build` only after Gate B settled **post-Notes**.

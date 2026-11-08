# Code review log

**Overall Result:** clean  
**Updated:** 2026-11-08T13:22:20+07:00 · code-review-phase re-verify (settle-gen 3) — A7/Q7 closed

## Adversarial

**Result:** clean

Hunt: settle-gen 3 amend + fix-review A7/Q7 (below-`lg` min on spend-only grid); re-check Design Decision 2 Option A and prior header / hide-list / Spend always-on locks.

### Critical

None.

### Major

| ID | Location | Finding | Status |
|----|----------|---------|--------|
| A7 | `analytics-chart-layout.ts` `ANALYTICS_HERO_SPEND_ONLY_GRID` + details-off `heightClass` | Below-`lg` FILL collapse without row track. | **closed** — grid now `min-h-[360px] lg:min-h-0 lg:grid-rows-[560px]`; live + skeleton share token; unit asserts min + lg clear + 560 row |

### Enhancement / Nit

| ID | Location | Finding | Status |
|----|----------|---------|--------|
| A3 | `money-details-disclosure.test.ts` filter-persist case | Weak regex smoke; not a behavioral assert. | open (FYI, non-blocking) |
| A5 | `money-transaction-form.tsx` Exclude `ariaLabel` | Visible copy “Exclude from Insights and budget”; `ariaLabel` still “Exclude from Analytics and budget” (pre-existing). | open (FYI) |
| A6 | `app-header-override.tsx` actions comment | Comment still says actions are “preferred over CTA when set”; Money path now composes CTA+actions (loans family still prefer-actions). | open (FYI) |

### Round notes (settle-gen 3 re-verify)

- **A7 closed:** `ANALYTICS_HERO_SPEND_ONLY_GRID` = `min-h-[360px]` + `lg:min-h-0` + `lg:grid-rows-[560px]`. Details-off Spend `heightClass` = `CHART_CARD_HEIGHT_FILL` only (no TALL clip). Spend-only skeleton uses same grid + FILL.
- **Paid locks that hold:** triad `ANALYTICS_HERO_ROW_GRID` + TALL+FILL spend / side heights unchanged; Spend always mounted details-off; Income/Net gated; header toggle compose; hide lists; `?more=` orthogonal.
- No new Critical/Major. FYI A3/A5/A6 remain non-blocking.

## Quality

**Result:** clean

Five-axis pass against Design settle-gen 3 + UI skeleton parity after A7/Q7 fix.

### Critical

None.

### Major

| ID | Location | Finding | Status |
|----|----------|---------|--------|
| Q7 | spend-only hero (live + skeleton) | FILL without below-`lg` min. | **closed** — same token as A7; architecture of shared grid min is correct (one change for live + skeleton) |

### Enhancement / Nit

| ID | Location | Finding | Status |
|----|----------|---------|--------|
| Q3 | `useMoneyDetailsDisclosure` | Thin `useState` alias — fine per Design. | FYI |
| Q5 | Form JSX gate nesting | Deep `showDetails` / `!isSpecialKind` / transfer ternaries — hard to audit by eye; source tests cover Exclude/Repeat placement. | FYI |
| Q6 | Bills/savings share `MoneyTransactionsPage` | Toggle also appears on `/money/bills` + `/money/savings` (same component, not `isSection`). Pre-existing share; Design text locks `/money` only — product-consistent, not a gen3 regression. | FYI |

### Round notes (settle-gen 3 re-verify)

- **Correctness:** Decision 2 Option A met — lg 560 row + FILL; below-`lg` non-clipping min; triad regression covered by unit/source.
- **Architecture:** Shared layout token is the right fix site; no wrong-layer logic.
- **Security / perf:** Client-only class string; no API/auth; no new fetch cost.
- **Skeleton parity:** spend-only branch mirrors live grid + FILL (zero CLS).
- Adv + Quality both **clean** → Review clean.

## Merged

**Result:** clean (vacuous)

Lens plan `none` (Has API/DB no) — no planned lenses; **Lenses clean** vacuous. No `merge-findings` owed.

## Fix-review (settle-gen 3 — A7/Q7)

**Result:** verify-pass  
**Updated:** 2026-11-08T13:25:00+07:00  
**Mode:** Adv/Quality dirty (A7/Q7 below-lg spend-only collapse)

### Changes

- Failing unit first: `money-insights-details.test.ts` asserts `ANALYTICS_HERO_SPEND_ONLY_GRID` includes `min-h-[360px]` + `lg:min-h-0` (with existing `lg:grid-rows-[560px]`).
- `analytics-chart-layout.ts`: spend-only grid adds below-`lg` `min-h-[360px]` and `lg:min-h-0` so FILL parents keep a floor without TALL `max-h` clip at `lg`. Live + spend-only skeleton share the token.

### Verify (attempt 1)

| Check | Command / evidence | Result |
|-------|--------------------|--------|
| unit (header compose + details + spend height) | `pnpm exec tsx --import ./scripts/test-env.mjs --test` (11 files as Build settle-gen 3) | pass — 73/73 |
| typecheck | `pnpm typecheck` | pass |
| e2e browser | skipped — unit/source covers grid min + FILL; Task 6 manual height CLS still deferred to test-lite | skipped |

**Result:** verify-pass  

A7/Q7 code fix landed; Adv/Quality re-verified **clean** in this `code-review-phase` pass.

## Fix-review (prior settle-gen 2)

**Result:** verify-pass  
**Updated:** 2026-11-08T05:46:25Z  
**Mode:** Adv/Quality dirty (A4/Q4 e2e Notes & extras)

### Changes

- `e2e/money.spec.ts`: click **Show more information** before filling Notes (replaces **Notes & extras**).

### Verify (attempt 1)

| Check | Command / evidence | Result |
|-------|--------------------|--------|
| unit (amend suite) | `pnpm exec tsx --import ./scripts/test-env.mjs --test …` (6 files) | pass — 50/50 |
| typecheck | `pnpm typecheck` | pass |
| e2e string | `e2e/money.spec.ts` uses `Show more information`; no `Notes & extras` | pass |
| e2e browser | not re-run this Task (string retarget only; unit/typecheck bar for lite fix-review) | skipped |

**Result:** verify-pass  

Prior A4/Q4 remain closed; settle-gen 2 review found no new dirty items.

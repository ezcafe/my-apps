# Tests / Smoke

**Updated:** 2026-11-08T13:23:27+07:00  
**Result:** success  
**Test path:** lite  
**Smoke source:** Build-verify

## Smoke (Build-writes companion)

Paid at Build verify-pass (`Smoke source: Build-verify`). Mode simple · profile lite — Independent Smoke-Task not required for this Build bar.

## Test-lite (attempt 4, settle-gen 3 — pay test-stale)

| Step | Command | Result |
|------|---------|--------|
| unit (header compose + details + spend height) | `pnpm exec tsx --import ./scripts/test-env.mjs --test components/money-section-tabs.test.ts components/money-details-disclosure.test.ts components/money-insights-details.test.ts components/money-transaction-form-details.test.ts lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 73/73 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers header registration + compose + spend-only height; Task 2 notes skip OK without new Playwright case |

**Result:** success · **Test path:** lite — after Last verify-pass at `2026-11-08T06:21:41Z` (settle-gen 3)

## Covered contracts (amend settle-gen 3)

- `ANALYTICS_HERO_SPEND_ONLY_GRID` includes `lg:grid-rows-[560px]` (triad Spend 2×280 footprint)
- Details-off `SpendByCategoryCard` `heightClass` = `CHART_CARD_HEIGHT_FILL` (no `CHART_CARD_HEIGHT_TALL` max-h clip)
- Details-on triad still uses `ANALYTICS_HERO_ROW_GRID` + TALL+FILL spend / side heights
- Spend-only skeleton mirrors live grid + FILL heightClass
- Spend-only grid keeps below-lg min height so FILL does not collapse (fix-review)
- Prior contracts retained: hide lists, header compose, chip density, Exclude/Repeat gate, label a11y

## Build verify settle-gen 3 (attempt 1) — Spend full-height amend

| Step | Command | Result |
|------|---------|--------|
| unit (header compose + details + spend height) | `pnpm exec tsx --import ./scripts/test-env.mjs --test components/money-section-tabs.test.ts components/money-details-disclosure.test.ts components/money-insights-details.test.ts components/money-transaction-form-details.test.ts lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 72/72 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers header registration + compose + spend-only height; Task 2 notes skip OK without new Playwright case |

**Result:** verify-pass (settle-gen 3 — `ANALYTICS_HERO_SPEND_ONLY_GRID` → `lg:grid-rows-[560px]`; details-off Spend FILL only; triad unchanged; spend-only skeleton parity)

## Test-lite (attempt 3, settle-gen 2 — pay test-stale)

| Step | Command | Result |
|------|---------|--------|
| unit (header compose + details surfaces) | `pnpm exec tsx --import ./scripts/test-env.mjs --test components/money-section-tabs.test.ts components/money-details-disclosure.test.ts components/money-insights-details.test.ts components/money-transaction-form-details.test.ts lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 68/68 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers header registration + compose; Task 2 notes skip OK without new Playwright case |

**Result:** success · **Test path:** lite — after Last verify-pass at `2026-11-08T06:04:15Z` (settle-gen 2) — superseded by settle-gen 3 rebuild

## Build verify settle-gen 2 (attempt 1) — header placement amend

| Step | Command | Result |
|------|---------|--------|
| unit (header compose + details surfaces) | `pnpm exec tsx --import ./scripts/test-env.mjs --test components/money-section-tabs.test.ts components/money-details-disclosure.test.ts components/money-insights-details.test.ts components/money-transaction-form-details.test.ts lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 68/68 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers header registration + compose; Task 2 notes skip OK without new Playwright case |

**Result:** verify-pass (settle-gen 2 — header CTA+actions compose; surfaces register `useMoneyDetailsHeaderActions`; body/form toggle + skeleton ghosts dropped)

## Covered contracts (amend settle-gen 2)

- `MoneySectionTabs` composes CTA then `useAppHeaderActions` (does not replace CTA)
- `/money`, insights, `/money/new` register `MoneyDetailsToggle` via header actions; clear on unmount
- Body/form omit `MoneyDetailsToggle`; ledger / insights / form / bootstrap skeletons omit body “Show more information” ghost
- Prior contracts retained: hide lists, chip density, spend-only hero, Exclude/Repeat gate, label a11y

## Test-lite (attempt 2, settle-gen 1 — pay test-stale)

| Step | Command | Result |
|------|---------|--------|
| unit (details + adjacent hero) | `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/money-details-disclosure.test.ts components/money-transaction-form-details.test.ts components/money-insights-details.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 61/61 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers wiring; Task 2 notes skip OK without new Playwright case |

**Result:** success · **Test path:** lite — after Last verify-pass at `2026-11-08T05:46:25Z` (settle-gen 1) — superseded by settle-gen 2 rebuild

## Build verify settle-gen 1 (attempt 1) — amend rebuild

| Step | Command | Result |
|------|---------|--------|
| unit (details disclosure amend) | `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/money-details-disclosure.test.ts components/money-transaction-form-details.test.ts components/money-insights-details.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts` | pass — 57/57 |
| adjacent hero | `pnpm exec tsx --import ./scripts/test-env.mjs --test components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 4/4 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers wiring; Task 2 notes skip OK without new Playwright case |

**Result:** verify-pass (settle-gen 1 amend)

## Prior Build verify (settle-gen 0)

| Step | Command | Result |
|------|---------|--------|
| unit (details disclosure) | `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/money-details-disclosure.test.ts components/money-transaction-form-details.test.ts components/money-insights-details.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts` | pass — 51/51 |
| adjacent hero | `pnpm exec tsx --import ./scripts/test-env.mjs --test components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers wiring; Task 2 notes skip OK without new Playwright case |

## Fix-review verify (attempt 1, settle-gen 0)

| Step | Command | Result |
|------|---------|--------|
| unit (details + skeleton CLS) | `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/money-details-disclosure.test.ts components/money-transaction-form-details.test.ts components/money-insights-details.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts` | pass — 54/54 |
| typecheck | `pnpm typecheck` | pass |

**Result:** verify-pass (skeleton Show-details CLS + order; remount hook probe)

## Test-lite (attempt 1, settle-gen 0 — stale vs rebuild)

| Step | Command | Result |
|------|---------|--------|
| unit (details + adjacent hero) | `pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-usage-quick-pick.test.ts components/money-usage-quick-pick-n.test.ts components/money-details-disclosure.test.ts components/money-transaction-form-details.test.ts components/money-insights-details.test.ts components/insights-hero-duo-skeleton.test.ts components/analytics-dashboard-mom-wiring.test.ts components/money-amount-category-field.test.ts components/investment-insights-hero.test.ts components/loans-insights-hero.test.ts` | pass — 58/58 |
| typecheck | `pnpm typecheck` | pass |
| e2e `/money` light start | skipped — unit/source covers wiring; Task 2 notes skip OK |

**Result:** success · **Test path:** lite — superseded by settle-gen 1 rebuild

## Round notes

- Test-lite settle-gen 3 success 73/73 + typecheck; e2e skipped (unit/source covers wiring).
- Lite clear met after Last verify-pass at `2026-11-08T06:21:41Z` — return `candidate clear test-stale`.
- Prefer would be gate-c (blocking) — hard-stop; parent clears Notes + re-derives.
- E2E optional (lite): unit covers header registration + CTA compose + spend-only height; Playwright still finds “Show more information” by role on `/money/new`.

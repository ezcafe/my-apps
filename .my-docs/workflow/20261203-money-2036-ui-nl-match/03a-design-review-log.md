Result: clean

# 03a — Design Review Log

- **Workflow:** `20261203-money-2036-ui-nl-match`
- **Mode:** `full` · **Review profile:** `lite`
- **Has UI / API / DB / auth/PII/schema:** `yes | no | no | no`
- **Reviewed artifacts:** `02b-grill.md`, `03-design.md`, `04-tasks.md`

---

## Summary

The design in [03-design.md](./03-design.md) and task breakdown in [04-tasks.md](./04-tasks.md) are **clean** (zero Critical or Major findings). All four frontier decisions from [02b-grill.md](./02b-grill.md) are faithfully reflected, UI rules from `AGENTS.md` / `docs/DESIGN_GUIDE.md` are respected, and existing insights/hero/skeleton contract tests are preserved.

---

## Checks & Grounding

1. **Grill & Scope Alignment:**
   - `/money/insights` removes the `style === "2036"` layout gate in `components/analytics-dashboard.tsx` while keeping `style` passed to `colorByIndex(resolved, i, style)` for `/settings` token presets.
   - `FeatureImportAllWizard` (`components/feature-import-all-wizard.tsx`) is upgraded in place to the `max-w-3xl` 2036 hairline sheet so `/money/import/all`, `/loans/import/all`, and `/baby/import/all` share one consistent surface.
   - All `/loans/*` and `/investments/*` pages and matching loading skeletons are covered for 2036 hairline conversion with zero-CLS skeleton parity.
   - NL parser (`lib/money-nl-parser.ts`), `MoneyTransactionForm`, and `MoneyNLInputBar` cover `toAccountId`/`toAccountName`, conservative diacritic-folded tiered matching, manual-override-safe auto-clear, and inline suggestion chips.

2. **UI & Design System (`AGENTS.md` / `docs/DESIGN_GUIDE.md`):**
   - Uses semantic tokens (`border-border`, `bg-surface`), concentric radii (`rounded-[var(--radius-md)]` outer sheets, `rounded-[var(--radius-sm)]` inner chips/controls, sharp tables), `repeat(auto-fit, minmax(...))` grids, and skeleton parity.
   - Preserves existing contract test invariants in `components/money-insights-details.test.ts`, `components/loans-insights-hero.test.ts`, `components/loans-insights-urgency-skeleton.test.ts`, and `components/investment-insights-hero.test.ts`.

3. **External Grounding (`String.prototype.normalize` NFD):**
   - Verified via MDN / Unicode NFD documentation that `input.normalize("NFD").replace(/[\u0300-\u036f]/g, "")` (or `/\p{Diacritic}/gu`) strips combining diacritical marks, and explicit `.replace(/[đĐ]/g, "d")` is required for Vietnamese `đ`/`Đ` since `đ` does not decompose under NFD.

4. **Minor Implementation Notes (Non-Blocking):**
   - **Task 6 skeleton file paths:** `04-tasks.md` lists `components/investment-open-close-form-skeleton.tsx (or equivalent)` and `components/investment-statement-import-skeleton.tsx`; in the current repo, investment skeletons live in `components/investment-page-skeleton.tsx` (and route `loading.tsx` files). Update those existing exports in place during Task 6.
   - **`MoneyNLInputBar` test fixture:** `components/money-nl-input-bar.test.ts` currently defines `EMPTY_PARSED` with legacy fields (`amountMajor: ""`, `merchantName: ""`); Task 2 should align `EMPTY_PARSED` to `ParsedTransactionNL` including `toAccountId: null` and `toAccountName: null`.

---

## Verdict

- **Overall Result:** `clean`
- **Critical / Major:** 0
- **Minor:** 2 (non-blocking notes above)

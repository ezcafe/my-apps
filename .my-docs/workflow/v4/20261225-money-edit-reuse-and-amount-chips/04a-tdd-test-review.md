# TDD test plan review

**Result:** clean

## Review checks

- [x] **Vertical slices:** 1 test → minimal code → repeat (tracer bullet first)
- [x] **Public seams:** Tests target public interfaces, not internal helpers
- [x] **Boundary-only mocks:** Mock external boundaries only; internals stay real
- [x] **Non-tautological assertions:** Independent worked literals/specs
- [x] **Right-reason Red:** Clear expected Red failure before Green
- [x] **Done evidence:** Each slice names a check and its expected observable outcome
- [x] **Cross-slice checks:** Where needed, the combined behavior has a named check with an expected outcome. New automated cases also appear under `Planned tests`.

## Planned cases

| Case | Seam / boundary check | Status (`ok` \| `needs fix`) | Notes |
|------|-----------------------|------------------------------|-------|
| T1 | Public `MoneyQuickEntryFields` props, pure helper composition (`formatMoneyEntryAmount(appendVndAmountSuffix(...), "VND")`), and `renderToStaticMarkup`/static source checks (`tsx --test`); no mocks. | ok | Covers sibling `role="group"` placement after `</label>`, disabled-when-empty state, USD omission, `fx-hit-40`, and `gap-3`; real DOM clicks are covered in `T5` / `UI-1` because the repo has no `jsdom`/`@testing-library/react`. |
| T2 | Static source seam on `components/money-command-center.tsx` in `components/money-command-center.test.ts`; no mocks. | ok | Updates existing `<MoneyNLInputBar` assertion at line 67 to `<MoneyQuickEntryFields` inside `<form id={quickFormId}>` with `submitLabel="Save transaction"`. |
| T3 | Static source seam on `components/transaction-edit-form.tsx` and `components/money-analytics-skeleton.tsx` in `components/money-transaction-form-details.test.ts`; no mocks. | ok | Verifies `MoneyQuickEntryFields` reuse, `parseMoneyEntryAmount` / `formatMoneyEntryAmount`, `destinationAccount`, `variant="detail"` (`isDetail` wrapper/Cancel, `finishSuccess("save" \| "delete")` split, `showDelete` on `MoneyQuickAddSkeleton`), and unboxed `MoneyQuickAddSkeleton` parity. |
| T4 | Static source seam on `components/money-statement-detail.tsx` in `components/money-command-center.test.ts`; no mocks. | ok | Verifies `useState(false)` editing state, `Edit` `Button`, and `<TransactionEditForm variant="detail" ... />` inside `<section ... aria-label="Edit transaction">`; real click flow covered in `T5` / `UI-2`. |
| T5 | End-to-end Playwright DOM clicks on `/money/new` and `/money/transactions/[id]` in `e2e/money.spec.ts` (lines 696–720); mocks external GraphQL boundary only. | ok | Covers VND `000` / `000.000` chips (disabled when empty, append on click, hidden for USD) and inline Edit / Cancel / Save / Delete flows with concrete worked literals (`"Updated fixture groceries"`, `/money/bills`); leaves out-of-scope legacy redirect test at `e2e/money.spec.ts:468` untouched. |

## Cross-slice & slice check notes

- **Slices (`S1`–`S3`):** Ordered cleanly (`S1` extracts `MoneyQuickEntryFields` + `/money/new` wiring → `S2` reuses in `TransactionEditForm` + `MoneyQuickAddSkeleton` parity → `S3` wires `MoneyStatementDetail` inline edit + E2E). Each slice has explicit `Done evidence` commands and observable outcomes.
- **Cross-slice checks (`UI-1`, `UI-2`, `CHK-1`):** `UI-1` and `UI-2` verify mobile (390px) and desktop in light and dark modes, touch-target geometry (`fx-hit-40`, `gap-3`), and skeleton parity; `CHK-1` covers `pnpm lint && pnpm typecheck && pnpm test` plus targeted Playwright execution.

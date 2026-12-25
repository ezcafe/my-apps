# Code review log

**Result:** clean  
**Comparison:** Cumulative worktree vs build baseline (`7a8269c6d5000c304c062ac9840e74194f4cf0cc`) for owned paths only (`components/money-quick-entry-fields.tsx`, `components/money-quick-entry-fields.test.ts`, `components/money-command-center.tsx`, `components/money-command-center.test.ts`, `components/transaction-edit-form.tsx`, `components/money-analytics-skeleton.tsx`, `components/money-transaction-form-details.test.ts`, `components/money-statement-detail.tsx`, `e2e/money.spec.ts`). Pre-existing uncommitted edits in `components/money-command-center.tsx` and unrelated repo files were left intact.  
**Summary:** Extracts `MoneyQuickEntryFields` from `/money/new` with sibling VND `000` / `000.000` shortcut chips (`fx-hit-40`, `gap-3`, disabled when empty, hidden for non-VND) and reuses it in `TransactionEditForm` with `parseMoneyEntryAmount` / `formatMoneyEntryAmount` and transfer `destinationAccount`. Switches `/money/transactions/[id]` (`MoneyStatementDetail`) **Edit** to toggle `TransactionEditForm variant="detail"` inline with a `Modal` delete confirmation, `finishSuccess("save" | "delete")` routing split, and matching unboxed `MoneyQuickAddSkeleton`.

## Adversarial

**Result:** clean  
**Reviewed revision:** worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814

No Critical, Major, Minor, or Enhancement findings.

- **VND chip boundaries (`components/money-quick-entry-fields.tsx`):** `currency.toUpperCase() === "VND"` gates the group; `appendVndAmountSuffix(amountMajor, "000") === ""` disables both buttons when empty or non-numeric; chips sit as a sibling after `</label>` so label focus does not intercept clicks.
- **Edit hydration, parsing, and delete races (`components/transaction-edit-form.tsx`):** Hydrates `amountMajor` with `formatMoneyEntryAmount(minorToMajorInput(loaded.amountMinor, hydrationCurrency), hydrationCurrency)` and parses on submit via `parseMoneyEntryAmount(amountMajor, entryCurrency)` (preserving dot-grouped VND integers). `writeLock.current` guards concurrent submit/delete, `finishSuccess("delete")` in `isDetail` pushes `returnTo` before query invalidation without calling `onSaved?.()` (preventing a `"Transaction unavailable"` flash), and `isDetail` uses the in-page `Modal` confirmation (`closeDisabled={deleting}`) instead of `window.confirm`.

## Quality

**Result:** clean  
**Reviewed revision:** worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814

No Critical, Major, Minor, or Enhancement findings.

- **UI & design system (`AGENTS.md` / `DESIGN_GUIDE.md`):** Uses semantic tokens (`moneyCompactChipCls`, `border-border`, `bg-surface`), `rounded-[var(--radius-sm)]` on chips, `fx-hit-40` with `gap-3` / `gap-6` to prevent overlapping 44×44px hit areas, and unboxed `MoneyQuickAddSkeleton` parity (`showDelete={Boolean(onDelete) || variant === "detail" || variant === "page"}`).
- **Tests:** `components/money-quick-entry-fields.test.ts` covers helper composition and SSR markup; `components/money-transaction-form-details.test.ts` and `components/money-command-center.test.ts` cover edit-form reuse, `finishSuccess` split, skeleton parity, and inline `variant="detail"` wiring; `e2e/money.spec.ts` covers real DOM clicks, light/dark modes, 390px/1280px viewports, 44px hit targets, Cancel, Save, and Delete.

### SOLID (`AGENTS.md` & built-in checklist)

| Principle | Verdict | Reason |
|---|---|---|
| S | Pass | `MoneyQuickEntryFields` owns shared entry fields, `TransactionEditForm` owns edit/delete state, and `MoneyStatementDetail` owns detail/edit toggle. |
| O | Pass | `TransactionEditForm` extends to `variant="detail"` without duplicating form markup; `MoneyQuickEntryFields` extends `MoneyNLInputBarProps`. |
| L | Pass | `variant="detail"` preserves `TransactionEditForm` `onSaved`, `onClose`, and `returnTo` contracts. |
| I | Pass | `MoneyQuickEntryFieldsProps` omits internal `MoneyNLInputBar` flags (`statementEntry`, `hideInput`, `pickerAppearance`, `alwaysSearchAccounts`). |
| D | Pass | Components depend on pure formatting/parsing helpers and callback props rather than concrete storage/DOM details. |
| Overall | Pass | All applicable SOLID checks pass. |

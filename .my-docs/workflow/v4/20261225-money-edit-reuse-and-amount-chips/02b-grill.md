# Grill — design tree & decisions

**Result:** frontier-empty

## Codebase facts resolved
- `components/money-command-center.tsx:1126–1250`: `/money/new` quick-add form uses `Amount` hero input (`formatMoneyEntryAmount`), `Description` input, and `MoneyNLInputBar` (`statementEntry`, `hideInput`, `pickerAppearance="filter"`, `alwaysSearchAccounts`, `MoneyTransactionMoreFields hideNotes`). Submit uses `parseMoneyEntryAmount`.
- `components/money-statement-detail.tsx:16–67`: `/money/transactions/[id]` currently renders read-only detail view with an `<Link>` **Edit** button to `/money/transactions?edit=<id>&returnTo=...`.
- `components/transaction-edit-form.tsx`: Currently uses `MoneyNLInputBar` without `statementEntry`, separate `To account` field, and `parseMajorToMinor`.
- `lib/vnd-amount-suffix.ts`: `appendVndAmountSuffix(majorInput, "000" | "000000")` exists and returns `""` when blank.
- `lib/money-entry-amount.ts`: `parseMoneyEntryAmount` safely parses VND dot-grouped values (`"100.000"` → `100000`); `parseMajorToMinor` does not (`"100.000"` → `100`).
- `components/money-analytics-skeleton.tsx:676–708`: `MoneyQuickAddSkeleton` is the shared skeleton for `transaction-edit-form.tsx`, `transaction-edit-form-lazy.tsx`, and `transaction-edit-modal.tsx`.

## Design tree
- `[resolved]` `D-1`: Reuse `/money/new` quick-add fields on `/money/transactions/[id]` Edit click (switches page into edit mode with Save / Cancel / Delete) and inside `TransactionEditForm` for `?edit=<id>` and `TransactionEditModal` (user chose **Option 1A** in `01-idea.md`).
- `[resolved]` `D-2`: Always show `'000'` and `'000.000'` chips below `Amount` when currency is `VND`. Clicking appends via `appendVndAmountSuffix` and formats via `formatMoneyEntryAmount`. Disabled (no-op) when `Amount` is empty (user chose **Option 2A** in `01-idea.md`).
- `[auto-default]` `D-3`: Chip styling & accessibility — use `moneyCompactChipCls(false)` with `rounded-[var(--radius-sm)]`, `fx-press`, `disabled:cursor-not-allowed disabled:opacity-50`, `aria-label="VND amount shortcuts"`, `role="group"`, and `title="Add 000"` / `title="Add 000.000"`. Matches `lib/money-quick-pick-chip-cls.ts` and `docs/DESIGN_GUIDE.md` (clean-minimal tokens, concentric `--radius-sm`, transition specificity).
- `[auto-default]` `D-4`: Edit form VND amount parse safety — hydrate `amountMajor` with `formatMoneyEntryAmount(minorToMajorInput(loaded.amountMinor, entryCurrency), entryCurrency)` and parse on submit with `parseMoneyEntryAmount(amountMajor, entryCurrency)` using the selected account's currency (falling back to `defaultCurrency`). Prevents 1000× VND truncation bug (`lib/vnd-amount-suffix.test.ts:59–61`).
- `[auto-default]` `D-5`: Edit mode lifecycle on `/money/transactions/[id]` — `MoneyStatementDetail` toggles local `editing` state (`useState(false)`). When `editing` is `true`, renders `<TransactionEditForm transactionId={id} variant="detail" onClose={() => setEditing(false)} onSaved={() => setEditing(false)} returnTo={returnTo} />` (Cancel/Save return to read-only detail; Delete executes existing `handleDelete` and navigates to `returnTo`). Preserves existing `variant="page"`, `variant="modal"`, and `variant="inline"` behaviors.
- `[auto-default]` `D-6`: Skeleton parity — update `MoneyQuickAddSkeleton` in `components/money-analytics-skeleton.tsx` to mirror the unboxed `MoneyQuickEntryFields` layout (hero amount line, optional VND chips row, description input, hairline divider, picker row, submit + optional cancel/delete controls). Zero CLS across light/dark.
- `[auto-default]` `D-7`: Transfer `To account` picker — pass `destinationAccount={{ selectedId: effectiveToAccountId, onSelect: setToAccountId }}` into `MoneyQuickEntryFields` / `MoneyNLInputBar statementEntry` from `TransactionEditForm` and drop the duplicate standalone `To account` `<Field>` below the form.

## Material decisions
| ID | Date | Choice | Rationale | Supersedes |
|----|------|--------|-----------|------------|
| D-1 | 2026-12-25 | Extract shared `MoneyQuickEntryFields`; `/money/transactions/[id]` toggles inline edit mode; reuse in `TransactionEditForm` | Confirmed Option 1A in `01-idea.md` | — |
| D-2 | 2026-12-25 | Always show `000` and `000.000` chips below Amount when currency is `VND`; disabled when empty | Confirmed Option 2A in `01-idea.md` | — |
| D-3 | 2026-12-25 | Style chips with `moneyCompactChipCls(false)` + disabled state + `role="group"` | Matches `docs/DESIGN_GUIDE.md` & `lib/money-quick-pick-chip-cls.ts` | — |
| D-4 | 2026-12-25 | Use `formatMoneyEntryAmount` + `parseMoneyEntryAmount` in `TransactionEditForm` with account currency | Prevents VND dot-grouped truncation (`"100.000"` → `100`) | — |
| D-5 | 2026-12-25 | Local `editing` state in `MoneyStatementDetail` rendering `TransactionEditForm` (`variant="detail"` with Save/Cancel/Delete) | Keeps Edit on `/money/transactions/[id]` without changing URL contract for other routes | — |
| D-6 | 2026-12-25 | Update `MoneyQuickAddSkeleton` to match unboxed `MoneyQuickEntryFields` | Mandatory skeleton parity per `AGENTS.md` | — |
| D-7 | 2026-12-25 | Pass `destinationAccount` inside `MoneyNLInputBar statementEntry` for transfers in edit form | Matches `/money/new` layout and eliminates duplicate `To account` field | — |

Result: frontier-empty

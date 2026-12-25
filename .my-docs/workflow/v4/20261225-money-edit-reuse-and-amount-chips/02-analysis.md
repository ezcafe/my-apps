# Analysis — Money edit reuse and VND amount chips

**Result:** done

## Problem & confirmed scope
Source: `01-idea.md` (`#playback-1`).
1. **Option 1A:** Extract the `/money/new` quick-add form fields (`Amount` hero input + `'000'`/`'000.000'` chips + `Description` + `MoneyNLInputBar statementEntry`) into a shared component. Clicking **Edit** on `/money/transactions/[id]` switches that page directly into edit mode using the shared form (with Save / Cancel / Delete). Reuse the same shared form inside `TransactionEditForm` for `/money/transactions?edit=<id>` and `TransactionEditModal`.
2. **Option 2A:** Always show `'000'` and `'000.000'` chips below the `Amount` field when currency is `VND`. Clicking appends `"000"` or `"000000"` using `appendVndAmountSuffix` and formats with `formatMoneyEntryAmount`. Disabled (or no-op) when `Amount` is empty.

## Codebase facts (source provider)
- `components/money-command-center.tsx:1126–1250`: Real `/money/new` (`quickAdd`) form renders `<label>` Amount hero input (`formatMoneyEntryAmount`), `<Field label="Description"><Input ... /></Field>`, and `<MoneyNLInputBar statementEntry hideInput pickerAppearance="filter" alwaysSearchAccounts ... />` with `MoneyTransactionMoreFields` (`hideNotes`). Submit parses via `parseMoneyEntryAmount(effectiveAmount, entryCurrency)` (line 529).
- `components/money-statement-detail.tsx:16–67`: `/money/transactions/[id]` currently links **Edit** to `/money/transactions?edit=<id>&returnTo=...` instead of toggling inline edit mode.
- `app/(shell)/money/transactions/[id]/page.tsx`: Renders `<MoneyStatementDetail id={id} returnTo={...} />`.
- `components/transaction-edit-form.tsx:1–542`: Currently uses `<MoneyNLInputBar pickerAppearance="filter" hideInput ... />` with `statementEntry={false}` (compact boxed layout), a separate `To account` field for transfers, and `parseMajorToMinor(amountMajor, defaultCurrency)` / `minorToMajorInput(...)`. Used by:
  - `components/transaction-edit-form-lazy.tsx` (inline in `components/money-transaction-stream.tsx`)
  - `components/transaction-edit-modal.tsx` (`components/analytics-transactions-table.tsx`)
- `components/money-nl-input-bar.tsx:64,161,229–273`: When `statementEntry` is `true`, it uses `parseMoneyEntryAmount`, renders a top hairline divider (`border-t border-border pt-4`) instead of a boxed card, hides the compact amount keypad chip, hides Category on transfers, and shows `From account` + `To account` pickers inside the toolbar row.
- `lib/vnd-amount-suffix.ts:1–11`: Existing `appendVndAmountSuffix(majorInput, "000" | "000000")` strips non-digits, returns `""` for empty input, and appends zeros.
- `lib/money-entry-amount.ts:1–35`: Existing `parseMoneyEntryAmount` and `formatMoneyEntryAmount`. Critical invariant: for VND, `"100.000"` parses as `100000` in `parseMoneyEntryAmount`, whereas `parseMajorToMinor("100.000", "VND")` returns `100` (documented in `lib/vnd-amount-suffix.test.ts:59–61`).
- `components/money-transaction-form.tsx:1320–1369`: Legacy non-2036 VND suffix chip implementation (`000`, `000.000`, `role="group" aria-label="VND amount shortcuts"`). Uses `appendVndAmountSuffix`.
- `components/money-analytics-skeleton.tsx:676–708`: `MoneyQuickAddSkeleton` currently renders a boxed card skeleton (`rounded-[var(--radius-md)] border border-border bg-surface p-5`). Used by `transaction-edit-form.tsx`, `transaction-edit-form-lazy.tsx`, and `transaction-edit-modal.tsx`.
- `components/money-transaction-form-details.test.ts:130–142`: Asserts `<MoneyNLInputBar pickerAppearance="filter"`, `max-w-2xl`, and `<MoneyQuickAddSkeleton editing`.
- `components/money-command-center.test.ts:177–190`: Asserts `money-command-center.tsx` has `<form ... inputMode="decimal" ... <MoneyNLInputBar` and `submitLabel="Save transaction"`, and checks `MoneyStatementDetail` on `/money/transactions/[id]/page.tsx`.
- `e2e/money.spec.ts:467` & `696–720`: Existing E2E checks a legacy redirect expectation on `/money/transactions/missing?returnTo=...` (line 467) and expects `/money/transactions/${id}?returnTo=...` to redirect to `?edit=${id}` and edits `getByLabel("Notes")` (lines 696–720).

## Reuse candidates
- `components/money-quick-entry-fields.tsx` (new small shared component extracted directly from `money-command-center.tsx` lines 1138–1245) — holds Amount hero input + VND `'000'`/`'000.000'` chips + Description input + `<MoneyNLInputBar statementEntry ... />`.
- `appendVndAmountSuffix` (`lib/vnd-amount-suffix.ts`) — already exists and tested.
- `formatMoneyEntryAmount` & `parseMoneyEntryAmount` (`lib/money-entry-amount.ts`) — already exists.
- `moneyCompactChipCls` (`lib/money-quick-pick-chip-cls.ts`) — already provides `--radius-sm`, `fx-press`, semantic tokens, and focus ring.

## Blast radius & risk
- **UI only** (`Has UI = yes`, `API/DB/auth = no`). No backend schema, GraphQL contract, or auth changes.
- **Dirty worktree preservation:** `components/money-command-center.tsx`, `components/money-transaction-stream.tsx`, `components/money-statement.tsx`, and other files have pre-existing uncommitted changes. Only touch the exact `quickAdd` block in `components/money-command-center.tsx`.
- **High-impact correctness risk caught:** Switching `TransactionEditForm` to formatted VND amount strings (`"100.000"`) MUST also switch hydration/submit from `parseMajorToMinor` to `parseMoneyEntryAmount` + `formatMoneyEntryAmount`, otherwise saving a VND transaction silently truncates `"100.000"` → `100` (1000× data loss).
- **Description vs Notes:** Reusing `Description` input + `hideNotes` in `MoneyTransactionMoreFields` means `notes` state is edited via `Description` label (not `Notes`). Update `e2e/money.spec.ts` accordingly.
- **Skeleton parity:** Update `MoneyQuickAddSkeleton` to match the unboxed amount-first layout (`Amount` + chips placeholder + `Description` + hairline divider + picker row + action buttons).

Result: done

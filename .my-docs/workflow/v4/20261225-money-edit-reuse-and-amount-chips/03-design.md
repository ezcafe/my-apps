# Design (simple)

**Result:** done
**Confidence:** high — reuses existing `MoneyNLInputBar` (`statementEntry`), `appendVndAmountSuffix`, `formatMoneyEntryAmount`, `parseMoneyEntryAmount`, `moneyCompactChipCls`, and `fx-hit-40` patterns directly.
**Main uncertainty:** Pre-existing uncommitted edits in `components/money-command-center.tsx` and `components/money-transaction-stream.tsx` must be kept intact, and `e2e/money.spec.ts:468` carries a pre-existing legacy redirect expectation for `/money/transactions/missing` (out of scope, left untouched).
**What would raise confidence:** Passing unit tests via `pnpm test` (or targeted `pnpm exec tsx --import ./scripts/test-env.mjs --test ...` for `lib/vnd-amount-suffix.test.ts`, `components/money-quick-entry-fields.test.ts`, `components/money-command-center.test.ts`, and `components/money-transaction-form-details.test.ts`) plus targeted Playwright E2E walkthrough on `/money/new` and `/money/transactions/[id]` covering Save, Cancel, Delete, and VND chip clicks in both light and dark modes at 390px and desktop widths.

## Change & reuse

- **Reuse / smallest change:**
  - Extract a single shared component `MoneyQuickEntryFields` (`components/money-quick-entry-fields.tsx`) from the `quickAdd` form body in `components/money-command-center.tsx:1138–1245`.
  - Reuse `appendVndAmountSuffix` (`lib/vnd-amount-suffix.ts`), `formatMoneyEntryAmount` / `parseMoneyEntryAmount` (`lib/money-entry-amount.ts`), `moneyCompactChipCls` (`lib/money-quick-pick-chip-cls.ts`), and `MoneyNLInputBar` (`statementEntry`).
  - No new dependencies, no API/DB/auth changes.
- **What changes:**
  1. **New `components/money-quick-entry-fields.tsx`** (`D-1`, `D-2`, `D-3`):
     - Renders:
       - Hero `Amount` `<input inputMode="decimal" ...>` wrapped in its `<label>` + trailing `{currency}` label.
       - As a sibling *after* `</label>` (not nested inside `<label>`, avoiding label-focus interference), when `currency.toUpperCase() === "VND"`: `<div role="group" aria-label="VND amount shortcuts" className="flex flex-wrap gap-3">` containing two `<button type="button">` chips labeled `000` (`title="Add 000"`) and `000.000` (`title="Add 000.000"`), styled with `cn(moneyCompactChipCls(false), "fx-hit-40 disabled:cursor-not-allowed disabled:opacity-50")` (`rounded-[var(--radius-sm)]`, `fx-press`, semantic tokens). `fx-hit-40` (`app/globals.css:938-950`) guarantees a ≥44×44px touch target via `::after` while preserving the compact `min-h-8` chip height; `gap-3` (12px) horizontally and the parent `gap-6` (24px) vertically prevent extended hit areas from overlapping (since `lib/cn.ts` does not use `tailwind-merge`, adding `fx-hit-40` avoids `min-h-8` vs `min-h-11` class conflicts). Disabled when `appendVndAmountSuffix(amountMajor, "000") === ""`. On click: calls `onChangeAmount(formatMoneyEntryAmount(appendVndAmountSuffix(amountMajor, suffix), currency))`.
       - `<Field label="Description"><Input value={description} onChange={...} placeholder="Lunch" /></Field>`.
       - `<MoneyNLInputBar statementEntry hideInput pickerAppearance="filter" alwaysSearchAccounts ... {...barProps} />`.
  2. **`components/money-command-center.tsx`** (`D-1`, `D-2`):
     - Replace lines 1138–1245 inside `<form id={quickFormId} ...>` with `<MoneyQuickEntryFields ... />` passing existing `effectiveAmount`, `setOverrideAmount`, `entryCurrency`, `notes`, `setNotes`, and `MoneyNLInputBar` props. Preserve all unrelated dirty hunks.
  3. **`components/transaction-edit-form.tsx`** (`D-1`, `D-4`, `D-5`, `D-7`):
     - Replace the inline `<MoneyNLInputBar ... />` + standalone transfer `To account` field with `<MoneyQuickEntryFields ... />` (`notes` wired as `description`, `hideNotes` in `MoneyTransactionMoreFields`, `destinationAccount={{ selectedId: effectiveToAccountId, onSelect: setToAccountId }}`).
     - Compute `entryCurrency = accounts.find((a) => a.id === accountId)?.currency ?? defaultCurrency`.
     - Hydrate `amountMajor` with `formatMoneyEntryAmount(minorToMajorInput(loaded.amountMinor, hydrationCurrency), hydrationCurrency)`.
     - Parse on submit with `parseMoneyEntryAmount(amountMajor, entryCurrency)` (fixes VND dot-grouped truncation).
     - Add `variant?: "page" | "modal" | "inline" | "detail"` (`const isDetail = variant === "detail";`).
     - Include `isDetail` in the wrapper width check (`isModal || inline || isDetail`) so `/money/transactions/[id]` avoids nested `mx-auto max-w-2xl`, and in the **Cancel** branch (`isModal || inline || isDetail`) so Cancel renders `<Button type="button" ... onClick={onClose}>Cancel</Button>` instead of `<Link href={returnTo}>`.
     - Split `finishSuccess` by action (`finishSuccess(action: "save" | "delete")`):
       - `onSubmit` calls `await finishSuccess("save")`: invalidates queries, calls `onSaved?.()`, then calls `onClose?.()` for `modal | inline | detail` (and `router.push(returnTo)` for `page`).
       - `handleDelete` calls `await finishSuccess("delete")`: invalidates queries, then calls `onSaved?.()` + `onClose?.()` for `modal | inline`, and `router.push(returnTo)` for `page | detail` (does **not** call `onSaved?.()` in `detail`, avoiding a flash of `"Transaction unavailable"` before navigation finishes).
     - Update the loading skeleton branch (`components/transaction-edit-form.tsx:314`) to pass `showDelete={Boolean(onDelete) || variant === "detail" || variant === "page"}` to `MoneyQuickAddSkeleton` so the Delete card placeholder matches `detail` and `page` modes.
  4. **`components/money-statement-detail.tsx`** (`D-1`, `D-5`):
     - Add `const [editing, setEditing] = useState(false);`.
     - Replace the `<Link href="/money/transactions?...">Edit</Link>` with `<Button type="button" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>`.
     - When `editing` is `true`, render `<TransactionEditForm transactionId={id} variant="detail" returnTo={returnTo} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />` inside the existing `layout` `<section aria-label="Edit transaction">`. (`TransactionEditForm` already renders `MoneyQuickAddSkeleton` internally while loading.)
  5. **`components/money-analytics-skeleton.tsx`** (`D-6`):
     - Update `MoneyQuickAddSkeleton` to match the unboxed `MoneyQuickEntryFields` layout: hero amount skeleton + chip row skeleton + description input skeleton + top hairline divider + picker row skeleton + submit button skeleton + optional edit Cancel/Delete skeleton. Zero CLS.
  6. **Tests & docs**:
     - New `components/money-quick-entry-fields.test.ts` (`tsx --test` seam only — no `jsdom`/`@testing-library/react`: pure helper composition `formatMoneyEntryAmount(appendVndAmountSuffix(...), "VND")` + static/SSR markup checks for `role="group"` sibling placement, disabled-when-empty state, USD omission, and `fx-hit-40` + `gap-3`).
     - Update `components/money-transaction-form-details.test.ts` (static source seam: `MoneyQuickEntryFields` reuse, `parseMoneyEntryAmount` / `formatMoneyEntryAmount`, `finishSuccess("save" | "delete")` routing split, `isDetail` Cancel/wrapper handling, `showDelete={Boolean(onDelete) || variant === "detail" || variant === "page"}`, and unboxed `MoneyQuickAddSkeleton`).
     - Update `components/money-command-center.test.ts` (static source seam: update existing `<MoneyNLInputBar` assertion to `<MoneyQuickEntryFields`, and verify `MoneyStatementDetail` inline `variant="detail"` wiring).
     - Update `e2e/money.spec.ts` around lines 696–720 for real DOM click coverage: VND `000` / `000.000` chips on `/money/new` and `/money/transactions/[id]` (disabled when empty, append on click, hidden for USD), Edit staying on `/money/transactions/[id]`, Save returning to read-only detail, Cancel returning to read-only detail, and Delete navigating to `returnTo`. Leave `e2e/money.spec.ts:468` (pre-existing legacy redirect test for `/money/transactions/missing`, cited as `:467` in review log) untouched as out of scope.
- **Concrete example (VND chip behavior):**
  - Currency `VND`, `Amount = ""` → chips `000` and `000.000` are visible and `disabled`.
  - Currency `VND`, `Amount = "25"` → click `000` → `appendVndAmountSuffix("25", "000")` = `"25000"` → `formatMoneyEntryAmount("25000", "VND")` = `"25.000"`.
  - Click `000.000` on `"25"` → `"25000000"` → `"25.000.000"`.
  - Click `000` on `"25.000"` → `"25000000"` → `"25.000.000"`.
  - Currency `USD`, `Amount = "25"` → VND chips are **not** rendered.
  - Edit submit with `"25.000"` (`VND`) → `parseMoneyEntryAmount("25.000", "VND")` = `25000` (not `25`).

## UI design and verification
- **Tokens & geometry:** Semantic tokens only (`border-border`, `bg-surface`, `text-foreground`, `text-muted`, `hover:bg-muted-surface`), concentric `rounded-[var(--radius-sm)]` for chips, `fx-press`, explicit transition properties from `moneyCompactChipCls`.
- **Light/dark parity:** Uses semantic tokens only; check both modes in `/settings`.
- **Mobile & desktop:** Uses existing responsive `clamp(2.625rem, 10cqi, 6rem)` amount sizing and `flex-wrap gap-3` chip row with `fx-hit-40` (≥44×44px touch targets, no overlapping extended hit areas). No hardcoded breakpoints.
- **Skeleton parity:** `MoneyQuickAddSkeleton` matches `MoneyQuickEntryFields` element order, unboxed hairline divider, and radii (`D-6`).

## Assumptions & risk
- `[assumed — reversible]` On `/money/transactions/[id]`, when `editing` toggles back to `false` after Save, React Query invalidation refreshes the displayed amount/notes/account/category immediately.
- `[assumed — reversible]` `variant="page"` stays supported in `TransactionEditForm` for `/money/transactions?edit=<id>` if navigated to directly; it shares the exact same `MoneyQuickEntryFields` and `parseMoneyEntryAmount` logic.
- **Test seam:** `MoneyQuickEntryFields` props, `appendVndAmountSuffix` + `formatMoneyEntryAmount` + `parseMoneyEntryAmount` pure helpers, `TransactionEditForm` / `MoneyStatementDetail` rendered UI on `/money/new` and `/money/transactions/[id]`.
- **Verify:** Unit tests via `pnpm test` (`node scripts/run-unit-tests.mjs`) or targeted `pnpm exec tsx --import ./scripts/test-env.mjs --test ...`, and targeted Playwright E2E checks from `e2e/money.spec.ts` listed in `04-tasks.md` (`T5`, `UI-1`, `UI-2`). Note: `package.json` has no `jsdom` or `@testing-library/react`, so real DOM click checks live in Playwright (`T5` / `UI-1` / `UI-2`).

## Proposed Has (orchestrator applies to card)
- `Has UI / API / DB / auth/PII/schema`: `yes | no | no | no` (changes `components/money-quick-entry-fields.tsx`, `components/money-command-center.tsx`, `components/transaction-edit-form.tsx`, `components/money-statement-detail.tsx`, and `components/money-analytics-skeleton.tsx`; no API/DB/auth files touched).

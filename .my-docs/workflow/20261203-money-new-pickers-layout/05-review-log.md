# Code Review Log: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

Result: clean

## Adv

Result: clean

- **Caller & prop coverage**: `MoneyNLInputBar` has a single production caller (`components/money-transaction-form.tsx`) and one test caller (`components/money-nl-input-bar.test.ts`); all new props (`categories`, `selectedCategoryId`, `onSelectCategory`, `accounts`, `selectedAccountId`, `onSelectAccount`, `dateValue`, `onChangeDate`) are wired and typechecked (`pnpm typecheck` exited 0).
- **Date formatting & fallback**: `formatDateDDMMYYYY(isoDate)` in `lib/money-date-calendar.ts` trims input, parses strict `YYYY-MM-DD`, returns `DD/MM/YYYY`, and falls back to `isoDate` for non-ISO values.
- **State & edge cases**:
  - `activePanel` is mutually exclusive (`"keypad" | "category" | "account" | "date" | null`), so opening one inline picker closes any other.
  - Empty `categories` or `accounts` arrays render muted empty-state hints (`"No categories available"`, `"No accounts available"`) rather than blank containers.
  - Clicking the Date pill syncs `calendarView` to `effectiveDate` before opening, and clicking `Today`, `Yesterday`, or any calendar day cell updates `occurredAt` (preserving its time component in `MoneyTransactionForm`) and closes the panel.
- **No unintended side effects**: `useMoneyDetailsHeaderActions` was removed from `MoneyTransactionForm` and `<MoneyDetailsToggle />` is placed next to `{submitLabel}` in the bottom action row without altering form submission or disclosure state semantics.

## Quality

Result: clean

- **Design & task alignment**: Matches `03-design.md` and `04-tasks.md` across `lib/money-date-calendar.ts`, `components/money-nl-input-bar.tsx`, `components/money-transaction-form.tsx`, `components/money-nl-input-bar.test.ts`, and `components/money-transaction-form-details.test.ts`.
- **Design guide compliance (`docs/DESIGN_GUIDE.md`)**:
  - Uses semantic tokens only (`border-border`, `bg-surface`, `bg-muted-surface`, `text-foreground`, `text-muted`, `border-accent`, `bg-accent/10`, `text-accent`, `ring-ring`).
  - Concentric radii: outer container uses `rounded-[var(--radius-md)]`; inner panels and pills use `rounded-[var(--radius-sm)]`.
  - Transition specificity: `transition-[background-color,border-color,transform] duration-150` + `fx-press` (no `transition` shorthand).
  - Hit areas: icon-only calendar month navigation buttons (`‹` / `›`) include `fx-hit-40` and are separated by `min-w-28` so hit areas do not overlap.
  - Skeleton parity: `MoneyDashboardSkeleton` mirrors the collapsed `MoneyNLInputBar` state (`activePanel` starts `null`, `allFieldsOpen` starts `false`).
- **Verification observed**:
  - `pnpm exec tsx --test components/money-nl-input-bar.test.ts components/money-transaction-form-details.test.ts components/money-details-disclosure.test.ts`: 27 passed, 0 failed.
  - `pnpm typecheck`: passed (exit 0).
  - `eslint` on all 5 changed/new files: 0 errors (4 pre-existing warnings in `components/money-transaction-form.tsx`).

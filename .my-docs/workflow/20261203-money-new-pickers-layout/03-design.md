# Design: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

Result: done

## 1. Date Formatting Helper (`lib/money-date-calendar.ts`)

Add a pure helper `formatDateDDMMYYYY(isoDate: string): string`:
- Parses `YYYY-MM-DD` (matching `/^(\d{4})-(\d{2})-(\d{2})$/`) and returns `${dd}/${mm}/${yyyy}` (e.g. `"2026-12-03"` -> `"03/12/2026"`).
- Falls back to `isoDate` if the input does not match `YYYY-MM-DD`.

## 2. `MoneyNLInputBar` (`components/money-nl-input-bar.tsx`)

### State & Props
- Replace `keypadOpen: boolean` with:
  ```ts
  type ActivePanel = "keypad" | "category" | "account" | "date" | null;
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const togglePanel = (panel: Exclude<ActivePanel, null>) =>
    setActivePanel((prev) => (prev === panel ? null : panel));
  ```
- Extend `MoneyNLInputBarProps` with:
  - `categories: ReadonlyArray<{ id: string; name: string; budgetPct?: number }>`
  - `selectedCategoryId: string`
  - `onSelectCategory: (id: string) => void`
  - `accounts: ReadonlyArray<{ id: string; name: string; balanceLabel?: string }>`
  - `selectedAccountId: string`
  - `onSelectAccount: (id: string) => void`
  - `dateValue: string` (`YYYY-MM-DD`)
  - `onChangeDate: (date: string) => void`

### Pill Row
- **Amount pill**: `onClick={() => togglePanel("keypad")}`, `aria-expanded={activePanel === "keypad"}`.
- **Category pill**:
  - Visible text: `{categoryLabel || "Auto"}` (no `"Category:"` prefix).
  - `aria-label={`Category: ${categoryLabel || "Auto"}`}`, `aria-expanded={activePanel === "category"}`.
  - `onClick={() => togglePanel("category")}`, active style `border-accent bg-accent/10 text-accent` when `activePanel === "category"`.
- **Account pill**:
  - Visible text: `{accountLabel || "Default"}` (no `"Account:"` prefix).
  - `aria-label={`Account: ${accountLabel || "Default"}`}`, `aria-expanded={activePanel === "account"}`.
  - `onClick={() => togglePanel("account")}`, active style when `activePanel === "account"`.
- **Date pill**:
  - Interactive `<button type="button">` with `onClick={() => togglePanel("date")}`, `aria-expanded={activePanel === "date"}`.
  - Visible text: `{formatDateDDMMYYYY(dateValue || dateLabel)}` (e.g. `"03/12/2026"`, no `"Date:"` prefix).
  - `aria-label={`Date: ${formatDateDDMMYYYY(dateValue || dateLabel)}`}`, active style when `activePanel === "date"`.

### Mutually-Exclusive Inline Picker Slot
Rendered in the exact slot below the pill row (`rounded-[var(--radius-sm)] border border-border bg-muted-surface/50 p-3`), matching the Tactile numeric keypad:
- **`activePanel === "keypad"`**: Existing Tactile numeric keypad (`role="group" aria-label="Tactile numeric keypad"`).
- **`activePanel === "category"`**: `role="group" aria-label="Category picker"`:
  - Compact 2036 hairline/pill wrap (`flex flex-wrap gap-1.5`):
    - `"Auto"` button (`selectedCategoryId === ""`) + one button per category (`item.name`, optional `Math.round(item.budgetPct)%` muted suffix).
    - Clicking a pill calls `onSelectCategory(id)` and closes the panel (`setActivePanel(null)`).
    - Selected item uses `border-accent bg-accent/10 text-accent`; unselected uses `border-border bg-surface text-foreground hover:bg-muted-surface`.
    - If `categories.length === 0`, shows a muted empty hint (`"No categories available"`).
- **`activePanel === "account"`**: `role="group" aria-label="Account picker"`:
  - Compact 2036 hairline/pill wrap (`flex flex-wrap gap-1.5`):
    - One button per account (`item.name`, optional `item.balanceLabel` in `tabular-nums text-muted`).
    - Clicking a pill calls `onSelectAccount(id)` and closes the panel (`setActivePanel(null)`).
    - If `accounts.length === 0`, shows `"No accounts available"`.
- **`activePanel === "date"`**: `role="group" aria-label="Date picker"`:
  - Top row: `"Today"` and `"Yesterday"` hairline pills + month navigation (`‹`, month/year title, `›`).
  - 7-column compact calendar grid using `CALENDAR_WEEKDAY_LABELS` and `calendarMonthCells(view.year, view.monthIndex)` from `@/lib/money-date-calendar`.
  - Clicking Today, Yesterday, or any day cell calls `onChangeDate(date)` and closes the panel (`setActivePanel(null)`).

## 3. `MoneyTransactionForm` (`components/money-transaction-form.tsx`)

1. Remove `useMoneyDetailsHeaderActions(showDetails, setShowDetails);` (and its unused import if no longer needed).
2. Import `MoneyDetailsToggle` from `@/components/money-details-disclosure`.
3. Pass `categories`, `selectedCategoryId={categoryId}`, `onSelectCategory={(id) => { setSelectedCategoryId(id); setCategoryEmptyOnOther(id === ""); }}`, `accounts`, `selectedAccountId={accountId}`, `onSelectAccount={setSelectedAccountId}`, `dateValue={splitDateTimeLocal(occurredAt).date}`, and `onChangeDate={(date) => { const { time } = splitDateTimeLocal(occurredAt); setOccurredAt(joinDateTimeLocal(date, time)); }}` to `<MoneyNLInputBar />`.
4. In the bottom action row (`Save transaction` button row), render:
   ```tsx
   <MoneyDetailsToggle
     showDetails={showDetails}
     onToggle={() => setShowDetails((v) => !v)}
   />
   ```
   right next to `<Button type="submit" size="sm" ...>{submitLabel}</Button>`.

## 4. Design System Compliance

- Semantic tokens only (`border-border`, `bg-surface`, `bg-muted-surface`, `text-foreground`, `text-muted`, `border-accent`, `bg-accent/10`, `text-accent`, `ring-ring`).
- Concentric radii: outer `rounded-[var(--radius-md)]`, inner panels & pills `rounded-[var(--radius-sm)]`.
- Transition specificity: `transition-[background-color,border-color,transform] duration-150` + `fx-press`.
- Survives light/dark mode in `/settings`.

Result: clean

# Design Review Log: `20261203-money-new-pickers-layout`

**Stage:** `design-verify-phase` (Mode `simple`, Review profile `lite`)  
**Scope:** `03-design.md`, `04-tasks.md`  
**Isolated surfaces:** API (`skipped` — Has API = `no`), DB (`skipped` — Has DB = `no`)

## Checklist

- **Design present & Grill settled:** `03-design.md` (`Result: done`) and `04-tasks.md` are present; `01-idea.md` (`Result: confirmed`) and `00-run.md` (`ideation-confirmed`, `02b frontier-empty`) have no open Grill or Build-critical frontier.
- **Codebase & prop wiring:**
  - `lib/money-date-calendar.ts` already exports `CALENDAR_WEEKDAY_LABELS` and `calendarMonthCells`; adding `formatDateDDMMYYYY` fits cleanly.
  - `components/money-nl-input-bar.tsx` currently uses `keypadOpen: boolean` and static/all-fields-toggling Category, Account, and Date pills; replacing with `activePanel: "keypad" | "category" | "account" | "date" | null` and adding `categories`, `selectedCategoryId`, `onSelectCategory`, `accounts`, `selectedAccountId`, `onSelectAccount`, `dateValue`, `onChangeDate` is complete and unambiguous.
  - `components/money-transaction-form.tsx` currently calls `useMoneyDetailsHeaderActions(showDetails, setShowDetails)` and renders `Save transaction` inside `{!use2036Form || allFieldsOpen ? ... : null}`; moving `<MoneyDetailsToggle />` next to `Save transaction` matches the confirmed idea and design.
- **Design system (`AGENTS.md` / `docs/DESIGN_GUIDE.md`):**
  - Uses semantic tokens (`border-border`, `bg-surface`, `bg-muted-surface`, `text-foreground`, `text-muted`, `border-accent`, `bg-accent/10`, `text-accent`, `ring-ring`) — survives light/dark mode in `/settings`.
  - Concentric radii (`rounded-[var(--radius-md)]` outer, `rounded-[var(--radius-sm)]` inner panels/pills).
  - Specific transition properties (`transition-[background-color,border-color,transform] duration-150`) + `fx-press`.
- **Skeleton parity & tests:**
  - `components/money-dashboard-skeleton.tsx` (`MoneyDashboardSkeleton`) matches the collapsed `MoneyNLInputBar` state (`activePanel === null`, `allFieldsOpen === false` in transaction mode) with zero CLS.
  - `04-tasks.md` includes updating `components/money-transaction-form-details.test.ts` (which currently asserts `useMoneyDetailsHeaderActions` and no `<MoneyDetailsToggle` in form) and adding `components/money-nl-input-bar.test.ts`.

## Findings

- **Critical:** 0
- **Major:** 0
- **Minor / Notes:** None.

# Test Report: `/money/new` Inline Pickers, Pill Labels & "Show more information" Placement

Result: success
Test path: lite

## Test-Lite Verification

### TypeScript Typecheck
Command: `pnpm typecheck` (`node ./node_modules/typescript/lib/tsc.js --noEmit`)
- **Status:** Passed (exit 0, 0 errors)

### Full Unit Test Suite
Command: `pnpm test` (`node scripts/run-unit-tests.mjs`)
- **Status:** Passed (exit 0)
- **Main suite:** 1688 tests, 1661 passed, 0 failed, 27 skipped (DB integration tests skipped without live DB).
- **Module-mocks suite:** 24 tests, 24 passed, 0 failed.

### Targeted ESLint
Command: `NODE_OPTIONS='--require ./scripts/resolve-typescript6.cjs' npx eslint lib/money-date-calendar.ts components/money-nl-input-bar.tsx components/money-nl-input-bar.test.ts components/money-transaction-form.tsx components/money-transaction-form-details.test.ts`
- **Status:** Passed (exit 0, 0 errors; 4 pre-existing warnings in `components/money-transaction-form.tsx`)

## Build Verification

### Targeted Unit Tests
Command: `npx tsx --import ./scripts/test-env.mjs --test components/money-nl-input-bar.test.ts components/money-transaction-form-details.test.ts components/money-details-disclosure.test.ts`
- **Status:** Passed (27/27 tests, 10 suites, 0 failed)
- **Covered:**
  - `formatDateDDMMYYYY("2026-12-03")` returns `"03/12/2026"`, with fallback for non-ISO strings.
  - `MoneyNLInputBar` omits `"Category:"`, `"Account:"`, and `"Date:"` prefixes from pill labels, formats Date as `DD/MM/YYYY`, and renders Date as an interactive `<button type="button">`.
  - `MoneyNLInputBar` uses mutually-exclusive `activePanel` state (`"keypad" | "category" | "account" | "date" | null`) with `aria-expanded` on all 4 picker pills and renders Category, Account, and Date picker panels.
  - `MoneyTransactionForm` renders `<MoneyDetailsToggle>` next to `Save transaction` (`{submitLabel}`) and no longer calls `useMoneyDetailsHeaderActions`.

### Full Unit Test Suite
Command: `pnpm test`
- **Status:** Passed
- **Main suite:** 1688 tests, 1661 passed, 0 failed, 27 skipped (DB integration tests skipped without live DB).
- **Module-mocks suite:** 24 tests, 24 passed, 0 failed.

### TypeScript Typecheck
Command: `pnpm typecheck` (`node ./node_modules/typescript/lib/tsc.js --noEmit`)
- **Status:** Passed (0 errors)

### Targeted ESLint
Command: `NODE_OPTIONS='--require ./scripts/resolve-typescript6.cjs' npx eslint lib/money-date-calendar.ts components/money-nl-input-bar.tsx components/money-nl-input-bar.test.ts components/money-transaction-form.tsx components/money-transaction-form-details.test.ts`
- **Status:** Passed (0 errors; 4 pre-existing warnings in `components/money-transaction-form.tsx`)

## Smoke
Smoke source: Build-verify
- Verified `MoneyNLInputBar` SSR markup (`renderToStaticMarkup`), `formatDateDDMMYYYY`, `MoneyTransactionForm` details toggle placement, full `pnpm test`, `pnpm typecheck`, and ESLint on all touched files.

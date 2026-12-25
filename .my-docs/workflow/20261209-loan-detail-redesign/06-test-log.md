# Test log

**Result:** success  
**Test path:** lite  
**Smoke source:** Build-verify

## Smoke

- Red before production edits. The layout test failed because the loading and live page had separate layout definitions. The authenticated Chromium test loaded the fixture and failed because Next installment had no inline status.
- Green after the rebuild. The layout test passed. Four Chromium cases passed at 320px and 1280px in light and dark. They cover the region order, next installment, both payment dialogs, schedule paging and paid filter, payoff legend toggle, and no page overflow.
- `pnpm typecheck`, ESLint on the changed UI and focused tests, and `git diff --check` passed.
- The parent attempted the broader combined finance check before this build. It stopped at the Loans Insights toggle before reaching loan detail.

## Test-lite

- The loading layout test passed with `node --import tsx --import ./scripts/test-env.mjs --test components/loan-detail-skeleton.test.ts`.
- All four focused Chromium cases passed at 320px and 1280px in light and dark. They verify the exact remaining balance, section order, payment dialogs, schedule pagination and filtering, the payoff chart legend, and page width.

## Payment schedule style follow-up

- Reproduced the mismatch in Chromium at 1280px in light mode. The schedule used automatic table layout while Your loans uses fixed layout. The shared-table unit check also failed before the change.
- The schedule and its skeleton now use the same table frame, headers, and row styles as Your loans. On narrow screens both tables scroll horizontally within their own frame.
- All four focused Chromium cases passed after the change. They check fixed layout, header styling, cell padding and alignment, and the existing schedule interactions. Five focused unit tests, typecheck, lint, and the whitespace check passed.
- The existing Finance home statements browser test also passed at 1280px in light mode.

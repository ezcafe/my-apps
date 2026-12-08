# Money code review

## Adversarial

**Result:** clean

Rechecked the three findings after the fixes below. Accounts has no combined balance. Categories restricts its distribution to the default-currency account IDs and skips the query when none qualify. Transactions now opens standalone detail and reconstructs the applied filters from the validated Money return URL.

- **Mixed currencies in Accounts.** The new Accounts destination shows a total that adds every filtered account's minor units and labels the result with the workspace default currency. For example, a balance of 1,000 USD cents and a balance of 50,000 VND become 51,000 VND. Group totals by account currency or omit the combined total. Individual accounts already show the right currency. See `components/money-command-center.tsx`, Accounts section.
- **Mixed currencies in Categories.** The new Categories destination requests its distribution for every account and formats the results in the default currency. Apply the default-currency account filter before requesting the distribution as Reports does, including the empty-set case. See `distributionQuery` and `spendByCategoryId` in `components/money-command-center.tsx`.
- **Detail return loses ledger filters.** The standalone detail link is built only in the statement branch. The full ledger still opens the inline editor, and its applied filters live in component state. Opening detail and returning to a filtered ledger is part of the reviewed design. Add a route-level detail link and carry the applied filters in a validated return URL. The transaction URL initializer currently reads only `month` and `scope`, so forwarding the other parameters alone will not restore them. [Next.js page parameters](https://nextjs.org/docs/app/api-reference/file-conventions/page)

## Quality

**Result:** clean

- **Correctness and security.** The focused statement suite passed all five cases, including invalid month and return paths, default-currency account selection, and lossless date and filter round trips. Return links allow only known Money ledger paths. The build's authenticated fixture test also passed the detail round trip.
- **Readability and architecture.** The patch reduces the central Money component from 1,493 lines to 1,282 and extracts the statement layout, detail view and URL helpers. The route adapters use the existing workspace provider and data operations.
- **Performance.** Category distribution is gated by the active destination and eligible accounts. Query keys keep workspace and filter state distinct. The reachability, keyboard and fixture checks cover the rebuilt statement. Live database writes and broad visual and loading-state verification are still test-stage work.

## Review fixes

Removed the combined Accounts balance and daily ledger totals. Categories distribution now queries only eligible default-currency accounts. Ledger rows show account currency. Transactions opens standalone detail and carries selected dates and dimensions into the return link. Applying ledger filters also updates the current URL so browser Back restores them.

The new URL round-trip test failed before implementation and passed afterward. TypeScript, 29 focused tests and the authenticated fixture browser test passed. The browser test now includes a round trip through standalone detail with the Spending scope, month, account and transaction kind intact.

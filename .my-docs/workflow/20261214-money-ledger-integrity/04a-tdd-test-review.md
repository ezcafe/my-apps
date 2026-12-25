Result: clean

# TDD test plan review

## Required browser tests for Build

Use this review and [04-tasks.md](04-tasks.md) together as the mandatory test plan. Add these three named tests to `e2e/money-ledger.spec.ts`. Run each test against the affected path before changing production code for that case. Keep the failing assertion and command as RED evidence. Rerun the same assertions for GREEN and include the cases in the final Playwright run with the setup in 04.

### U1-large · saves a 3,000,000,000 VND opening balance

**Batch C, alongside B3-graphql-c and U1.** In a VND workspace, open Money Settings → Accounts, enter 3000000000 in the real add-account form, and submit. Observe the real `moneyAccountCreate` response. Assert that the new account is saved and that its row shows exactly 3,000,000,000 VND after reload, allowing the app's currency formatting.

**RED** captures the old GraphQL `Int` rejecting the amount and the account failing to save. **GREEN** requires a successful mutation and the exact persisted amount. [Account form](../../../components/money-settings/money-settings-accounts.tsx) · [GraphQL inputs](../../../lib/graphql/money-typeDefs.ts)

### U4-zip · restores both account balances from an Export all download

**Batch E, alongside E2 and U4, with account and transfer setup from C and D.** Use two separate, authorized VND workspaces and two new source accounts. Open A at 1,000 VND and B at 200 VND. Adjust A to 1,130 VND, then transfer 250 VND from A to B. Reload in the source and check A = 880 VND and B = 450 VND. Click **Export all** and capture the actual downloaded ZIP. Switch to the empty target workspace, open **Import all**, upload that same file, and confirm after preview. Reload Accounts in the target and assert both restored balances individually. Then verify that each source account still shows its original balance after reloading the source.

**RED** uses the same setup actions on the old app, where the adjustment is a balance edit. Capture the target balance mismatch when the old ZIP restore posts transfers on top of exported final balances. **GREEN** restores A = 880 VND and B = 450 VND from the ZIP produced by the updated app. [Export and Import all links](../../../components/money-workspace-settings.tsx) · [Import all wizard entry](../../../app/(shell)/money/import/all/page.tsx) · [Current import balance writes](../../../lib/money-import.ts)

### U5-cash · applies deposits and withdrawals once to Money

**Batch E, alongside E3 and U5.** Fund a USD account at 10,000 minor units and use a USD investment instrument. Submit a real 3,000-minor-unit deposit through the authenticated Playwright browser context using `investmentActivityCashMove`, then reload Money Accounts and assert 13,000. Submit a real 1,200-minor-unit withdrawal and reload to assert 11,800. Both writes use zero fees. For the cTrader path, select a separate funded USD account starting at 10,000 in the statement wizard. Preview and commit a fresh cash-only cTrader HTML file with a broker and account number, plus a Transactions table with a 2,500 deposit and a 700 withdrawal with distinct IDs. Assert the two cash rows in preview and successful commit, then reload Money Accounts and assert 11,800 after the first import. Use `expect.soft` for the manual balance assertions so the RED run records both mismatches and still reaches the import.

**RED** records successful writes that leave the balance at its funded baseline. **GREEN** requires each exact post-reload balance and the first import's net increase of 1,800. The standalone cash mutation has no form caller, so the test sends it within the authenticated browser session and checks its result through the UI. The cTrader portion uses the existing upload, preview and commit controls. [Cash mutation](../../../lib/investment-gql-documents.ts) · [Cash activity service](../../../lib/investment-services/activities.ts) · [Statement wizard](../../../components/investment-settings/investment-statement-import-wizard.tsx) · [Statement write path](../../../lib/investment-services/import-statement.ts)

## Checks that passed

- **Regression and atomicity.** All 32 cases are named and mapped to batches. The plan checks individual accounts when totals could cancel. It covers legacy unknown values, rolled-back writes, RLS and roles, transfer and currency races, and duplicate requests from distinct sources. Two connections, observed lock acquisition, and both commit and rollback orderings give the race tests a way to distinguish the old behavior.
- **Order and RED evidence.** The 0056 CLI fixture can run in A before the migration. B upgrades the fixture and checks schema and core behavior. C–E add their own B3 assertions as each surface changes. F–G follow the P0 write paths. The plan requires the old behavior to fail before each fix, preserves baseline behavior where required, and rejects missing modules or connection failures as RED evidence.
- **Commands and isolation.** The focused `tsx` commands match the `pnpm test` runner and both planned `lib/*.test.ts` suites will be discovered. The Playwright command uses the configured `e2e` directory. The plan requires a confirmed disposable PostgreSQL 18 database, real RLS roles, an authenticated test session and a real app on the same test database. It requires reload checks, both themes and separate fixture data. [Unit runner](../../../scripts/run-unit-tests.mjs) · [Playwright config](../../../playwright.config.ts)

## Setup details for Build

- Guard the DB suite before fixture writes with an explicit disposable test connection. Run A1's old CLI as a child with that fixture URL explicitly set. For E2E, use a dedicated `E2E_BASE_URL` and verified test session. The Playwright config can reuse an existing server, so verify the server's database before issuing writes. Capture the failing assertion and the command used against that fixture. [Legacy CLI](../../../scripts/recompute-money-balances.mjs) · [Playwright config](../../../playwright.config.ts)

Only the plan was reviewed. No tests or source changes were made.

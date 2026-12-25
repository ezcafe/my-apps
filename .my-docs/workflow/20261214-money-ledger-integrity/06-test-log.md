# Build verification

**Result:** success

**Test path last run:** full

**Smoke source:** Smoke-Task

## Test-full verification · 2026-12-16

- **Candidate fingerprints.** `HEAD` `e904d2f523e8722bba34346d1ecc44c631093f98`; tracked binary diff SHA-256 `00242d9b1f3f750ba6139968e0d6b4fe8e90408af283ea9fc2365262a502e95c` (production code unchanged from the previous independently tested build). Only changed file vs previous independently tested build: `e2e/money-ledger.spec.ts` (SHA-256 `f1183de969676a49632c10b1e0f568431fc281287b90e64d29d028e8e8848fb1`).
- **Full browser rerun GREEN (production Chromium).** Evidence: `/private/tmp/my-apps-ledger-full-20261216/browser.log` (`17 passed (1.0m)`, 0 failed, 0 skipped across 17 tests):
  - `U1-large saves a 3,000,000,000 VND opening balance` (1.7s)
  - `U1-slow keeps the account form in place during a slow refresh in light` (1.1s, light desktop)
  - `U1-slow keeps the account form in place during a slow refresh in dark` (1.0s, dark mobile)
  - `U1 preserves current money during a rename and validates an explicit adjustment` (1.8s)
  - `U1 sets currency through the first-use dialog and blocks a later change after funding` (2.2s)
  - `U1-review confirms the currency of a funded legacy workspace before adding an account` (1.1s)
  - `U2 edits and deletes a transfer opened from its incoming leg` (3.8s)
  - `U2 selecting both transfer legs across pages deletes the pair once` (3.5s) — verified on the live `MoneyTransactionStream` table across pages with one delete; `AnalyticsTransactionsTable` (U2's second requested table) has no mounted entry point (a coverage limit already documented below).
  - `U4-zip restores both account balances from an Export all download` (7.0s)
  - `U5-cash applies deposits and withdrawals once to Money` (8.7s)
  - `U6 command retry after a lost response posts once` (971ms) — passed after correcting U6 date bounds to an explicit range around the submitted `occurredAt`.
  - `U7 statement repeats after a note edit and a lost response` (18.9s)
  - `U3 unclear transfer history and schedules remain visible without edit controls` (1.9s) — ran with the disposable owner URL (no skip).
  - `U4-csv accepts a complete transfer and prevents an incomplete transfer` (3.3s)
  - `U5 closing a position changes Money only after realization` (2.0s)
  - `U6 transaction form retry posts one row and accepts a new intention` (1.4s)
  - `G1 HTTP statement replay returns the original status and exact counts` (176ms)
- **Focused browser rerun GREEN.** Evidence: `/private/tmp/my-apps-ledger-full-20261216/browser-focus.log` (`2 passed (3.8s)`):
  - `U6 command retry after a lost response posts once` (1.0s)
  - `U3 unclear transfer history and schedules remain visible without edit controls` (1.9s)
- **Earlier independent runs and static checks (against unchanged production code).**
  - **DB suites:** 35 current (0057) and 3 legacy (0056) DB tests passed (2 legacy-only 0056 cases skipped in the 0057 run are covered by the 0056 run).
  - **Unit suite (DB-less):** 1,811 unit tests and 26 module mocks passed; 69 standalone environment-only unit cases were skipped (counted as skipped, not passed).
  - **Static & build:** `typecheck`, `schema export`, `git diff --check`, `lint` (0 errors, 50 warnings), and the webpack production build passed.
- **Historical findings (superseded by the GREEN reruns above).**
  - **Initial full browser run (FAIL):** `/private/tmp/my-apps-ledger-full-20261216/browser.before-062538.log` (`15 passed, 1 skipped, 1 failed (1.0m)` across 17 tests):
    - **U6 failed:** `U6 command retry after a lost response posts once` (`e2e/money-ledger.spec.ts:421:5`) failed at line 460 (`expect.soft(matching).toHaveLength(1)` received `[]` from the post-reload `moneyTransactions` query).
    - **U3 skipped:** `U3 unclear transfer history and schedules remain visible without edit controls` (`e2e/money-ledger.spec.ts:535:5`) was skipped in the initial full run.
    - **15 passed:** `U1-large`, `U1-slow` (light and dark), `U1` (rename/adjustment and first-use/currency guard), `U1-review`, `U2` (edit/delete and cross-page selection), `U4-zip`, `U5-cash`, `U7`, `U4-csv`, `U5` (close position), `U6` (transaction form retry), and `G1` (HTTP statement replay).
  - **Initial focused browser rerun:** `/private/tmp/my-apps-ledger-full-20261216/browser-focus.before-062243.log` (`1 passed, 1 failed (4.3s)`):
    - **U3 passed** (2.0s) when provided the isolated owner URL.
    - **U6 failed reproducibly** (1.2s) on its post-reload query (`expect.soft(matching).toHaveLength(1)` received `[]`).
  - **U6 root cause and correction (DB verified by supervisor):** Supervisor verified directly on the disposable DB that exactly one row with the expected note was posted for `Retry fixture account` with `occurredAt` `2026-12-16T05:00:00Z`, while the test ran at `2026-12-15T23:20Z` and the implicit GraphQL upper bound is the current instant. Updating `e2e/money-ledger.spec.ts` to use an explicit date range around the submitted `occurredAt` resolved the query bound without changing production code.

## Batch A

- **A1 RED** `MONEY_LEDGER_TEST_LEGACY=1 pnpm exec tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts` with the two explicit fixture connections. PostgreSQL 18 at 0056 ran the old CLI. The assertion that stored rows must remain unchanged found balance changes `400 → 100` and `9007199254740993 → -150`. The test cleaned up the two accounts and three transactions.
- **A1 GREEN** The same command on 0056 passed. The two account rows and three transaction rows were unchanged. The authorized fixture report returned `2`. A wrong role, omitted workspace, and nonexistent workspace returned `1`. The report contained the original unsafe decimal and no fixture names or notes.
- **A2-unit GREEN** `node --import tsx --import ./scripts/test-env.mjs --test lib/money-ledger.test.ts` passed both cases. The report separated offsetting differences of `5` and `-5`, marked both sides of a bad pair for review, and reconciled the adjustment.
- **Tested files** CLI SHA-256 `395d7d1db1b7a3e689337bd8cd3c31cd319b693c507918775df5bb6b1cdfd54d`, report SHA-256 `c79860f2550c80116038751cadc9c0c72c38a0a51867a7deaa368afcb739a858`.

## Batch B

- **B1 RED** `node --import tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts` with the dedicated fixture connections at 0056 accepted a one-leg transfer without a pair or direction. The test rolled the attempted insert back.
- **B1 upgrade GREEN** The 0056 fixture test applied 0057 in a transaction and checked unchanged `400`, null opening balance and flags, `SET NULL` after deleting category, merchant and recurrence, duplicate directions, missing direction or pair, unsupported `balance_applied=false`, unsafe adjustments and cross-workspace FK rejection. It then rolled the test fixture and DDL back. Reran A1 and B3 legacy read assertions in the same command, with three passing tests. Applied 0057 through `pnpm db:migrate` only on the dedicated current fixture database after the test.
- **B3-core RED** `node --import tsx --import ./scripts/test-env.mjs --test --test-name-pattern 'B3-core' lib/money-ledger.test.ts` found the minor-to-major conversion output `.91` for `.90` at the safe boundary, and a signed account total exceeded the safe range without throwing. The separate DB test confirmed Drizzle accepted a raw unsafe stored amount.
- **B3-core GREEN so far** The same unit assertions and VND input tests passed. A repeat of the legacy DB extraction test recovered the original unsafe decimal strings in the audit report and rejected the same values through the typed Drizzle schema.

## Current fixture checks

- **B2 GREEN** The 0057 fixture passed isolation and role-grant assertions for all three tables. The advisory-lock test passed the independent workspace FK and rollback-on-timeout assertions. Ran `node --import tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts` with explicit local owner, app, and maintenance fixture URLs on port 55491. A1 and B1 upgrade require the separate 0056 fixture and were skipped in these 0057 runs.
- **C RED and GREEN** The 0057 fixture command reproduced seeded accounts with null openings, a clone write denied by RLS, and an unsafe analytics total returned as a number. It subsequently passed C1, C2 access and archived balance, bootstrap through two calls, C3 clone and scoped resets, and the unsafe analytics cases. The final analytics fixture uses explicit date bounds and tests both an overflowing total and offsetting unsafe inputs. C2 race orderings, C3 reverse clone overlap, and the complete GraphQL scalar matrix still need evidence.
- **U1 RED** The earlier Playwright run against the 0056 baseline returned GraphQL Int overflow for 3,000,000,000 VND, overwrote the intervening deposit on rename, and permitted the funded workspace currency change.
- **U1 GREEN** `E2E_BASE_URL=http://localhost:3302 E2E_STORAGE_STATE=e2e/.auth/user.json E2E_SKIP_WEBSERVER=1 E2E_LEDGER_DISPOSABLE=1 pnpm exec playwright test e2e/money-ledger.spec.ts --grep U1` passed rename/adjustment and first-use/currency guard. The first run timed out waiting for the large-account mutation. The same run with `--grep U1-large` passed the actual mutation and reload check on retry.
- **D1 RED** `node --import tsx --import ./scripts/test-env.mjs --test --test-name-pattern D1 lib/money-ledger.test.ts` returned +100000 for an out leg that sorted after its in leg. The 0057 fixture command rejected the old writer's transfer because its insert had no direction.
- **D1 DB GREEN** The 0057 fixture command passed. A filtered incoming row returned both accounts and its tag. Updating it changed both account balances to 380000 and 120000. Deleting it restored 500000 and 0 and removed both entries. The suite reported 11 passed, 2 legacy-only skips.
- **Tested working changes** Batch C through the bootstrap, clone, reset and aggregate paths, plus the uncommitted D transaction service and account-balance changes. The latest passing DB run completed before subsequent browser form work.

## Batches D and E

- **D3 RED and GREEN** On the isolated 0057 database, the filtered destination balance could not reconstruct the transfer with the original filtered read. The replacement reads one snapshot with the other leg and adjustments. It reported 0 before receipt and 120000 after editing. Same D1 DB case, expanded to assert the history values.
- **D4 RED and GREEN** An old transfer recurrence hit the DB constraint by trying to post one leg. The replacement rejects it with MISSING_DIRECTION before posting and leaves the scheduled slot unchanged. Cross-workspace loan payment originally loaded the installment while the loan workspace's advisory lock was held by an independent connection. It now times out before lookup and leaves the Money workspace empty.
- **U2 RED and GREEN** Chromium on the 0056 baseline at port 3303 opened the incoming transfer through its real detail and edit links, then failed to find the source-account control. On the current 0057 app at port 3302, the final test passed real source and destination controls, persisted amounts after editing, and restored both balances after deleting the incoming leg. The current run used authenticated GraphQL for setup and the actual edit URL for UI assertions. Early runs stopped in cold compilation and account fixture setup. The passing run used `--grep U2 --timeout 120000`.
- **E1 RED and GREEN** On 0057 the old import reached the insert trigger without directions. After the fix, an incomplete group left no entries or tags. The same test committed 201 rows with the incoming and outgoing legs spanning the chunk boundary. The two balances finished at 1149 and 50.
- **E2 RED and GREEN** The original ZIP restore left target opening balances null and omitted transfer direction. A first corrected run found A restored to 750 because the export had missed the adjustment. The full isolated retest then passed with restored openings 1130 and 200, final balances 880 and 450, and every kind committed.
- **E3 RED and GREEN** The original deposit succeeded but did not change the 10000 balance. The replacement checked 13000 after deposit, 11800 after withdrawal, and 13100 after a separate 100 income and reversal of the withdrawal. Investments rejected an ordinary Money transaction ID and a second reversal. The 0057 fixture suite reported 16 passes and two legacy-only skips.
- **U4-zip and U5-cash GREEN** `E2E_BASE_URL=http://localhost:3302 E2E_STORAGE_STATE=e2e/.auth/user.json E2E_SKIP_WEBSERVER=1 E2E_LEDGER_DISPOSABLE=1 pnpm exec playwright test e2e/money-ledger.spec.ts --grep 'U4-zip|U5-cash' --timeout 120000` passed both cases. U4 used the real downloaded ZIP and checked both source and target balances. U5 checked manual USD cash moves and a real cTrader upload, preview, and commit on a separate USD account.
- **Still needed for full verification** D2 races, D4 injected loan rollback and cron race, U3, standalone CSV UI, position close in U5, B3-export-e and the complete final scope still need separate evidence. E1–E3 current PostgreSQL evidence is from the uncommitted working diff before replay changes.

## Batch F

- **U4-zip RED** The 0056 browser run confirmed a real ZIP preview and import. After navigating to the target, A still read 1380 and B −50, compared with 880 and 450 required by the same assertions.
- **F1 and F2 RED** The focused 0057 fixture command with `--test-name-pattern '^F'` showed that GraphQL rejected clientRequestId as an unknown field and ordinary requests with explicit IDs created zero request records.
- **F1 and F2 GREEN** The same command passed both cases. Concurrent labeled requests returned identical current JSON and one pair or ordinary entry with two tags and one recurrence. Payload changes and deleted-entry replay returned the expected conflict reasons. Four distinct or unlabeled intentions created four rows, with request records only for the two labeled requests.

## Batch G

- **U5-cash RED** The real 0056 browser calls succeeded, but the manual deposit, withdrawal and cTrader import each left Money at $100.00 instead of $130.00, $118.00 and $118.00 respectively.
- **G1 and G2 RED** The focused 0057 fixture command with `--test-name-pattern '^G'` reported three successful postings for one cTrader cash source ID and no rejection for a labeled cTrader row missing its claimed source.
- **G1 and G2 GREEN** The same command passed both cases. Two concurrent submissions with normalized equivalent source values and three copies of one cash ID created one effect. Preview found it after a Money note edit, and deletion retained the source record. Distinct source account numbers and rows without IDs each posted, while a currency mismatch left no extra effects or record.

## Final command evidence to date

- **Fixture** The upgraded 0057 database passed 25 checks and skipped the two 0056-only cases. The isolated 0056 target passed three cases with `--test-name-pattern 'A1|B1 upgrade|B3-core'`. Running the upgraded-only B1 assertion deliberately against 0056 still refused to pass, as expected. Logs are /private/tmp/my-apps-ledger-db-final.log and /private/tmp/my-apps-ledger-db-legacy-final.log.
- **Additional fixture assertions** C2 and C2-posting observed the second actor behind the exact workspace advisory lock and verified both currency/activity orderings. E3 checked concurrent close, one change to Money, and reversal through the linked activity. G1 checked exact source lookup after adding 5,001 unrelated journal rows. D2 read one filtered snapshot while the first edit held the lock, then checked that the overlapping edit saw the already committed amount. B3-export-e rejected an unsafe stored amount before returning a ZIP. The recurrence suite verified a concurrent occurrence posts once and repeats return SLOT_CHANGED.
- **Unit and tools** `env -u DATABASE_URL -u DATABASE_MAINTENANCE_URL pnpm test` passed 1,810 unit tests and 25 module-mock tests, with 56 environment-dependent skips. A later targeted unit run covered the changed CSV and statement parsers and passed 15 tests. `pnpm typecheck`, `pnpm api:export-schema`, and `git diff --check` passed. `pnpm lint` reported zero errors and 50 warnings. Unit and lint logs are /private/tmp/my-apps-ledger-unit-final.log and /private/tmp/my-apps-ledger-lint-final.log.

- **Scalar and loan follow-up** The full 0057 run found a GraphQL 17 array-coercion regression in the added scalar matrix. After using the installed scalar's input coercion hooks and mapping the outer auth guard, the scalar matrix passed. It verified object variables, a BigInt string, integer literal, account edit and budget of 3 billion, invalid shapes including arrays and FLOAT literals, and a FORBIDDEN currency mutation with a read-only API token. The same focused run verified that an injected error after loan posting rolled back the new entry, account balance and installment, then retried successfully. Log is /private/tmp/my-apps-ledger-scalar-loan-final.log.
- **Durable HTTP and validation** The isolated HTTP idempotency protocol suite passed 18 cases. The route suite passed 14 mock cases, including session requests missing a key and invalid submitted rows before claim. The parser test initially accepted a malformed date; strict cTrader row date validation passed that regression and ten existing parser tests. Live browser HTTP replay is a separate pending check.
- **Production candidate** The frozen tracked working diff from `e904d2f` is SHA-256 `5f83463eb44a7fcf06bc7a5a26ecd532ec8d09c5c78584f9be56bceb527fa91e`. New migration SHA-256 is `dc0bc5eb2fdaa57263458e43ead26750dab7549ce284e81b727fe2e2fb98dc67`. New ledger lock module SHA-256 is `6503efb420a4afc1dc40ad2485be9a8f6cd5a231dbc257c4e33ad9fca5e05cb8`.

- **C3 and F1 follow-up** The focused clone/retry tests passed. Opposite-direction clones both finished, restored the caller workspace scope, preserved opening amounts, and kept the request key in the source. An overflowing labeled write left no entry, tag, recurrence or key, and the identical request posted once after the account balance allowed it. Log is /private/tmp/my-apps-ledger-clone-retry-final.log.

## Full acceptance items awaiting evidence

- Browser evidence for U3 legacy history and schedules, U4 standalone CSV transfer validation, U5 position settlement, both U6 retry surfaces, U7 statement retry, and live G1 HTTP response replay is still pending.
- The U2 browser transfer edit/delete passed, but selecting both legs across pages in both tables still needs browser coverage. Theme checks were added to U1 for light desktop and dark mobile. Slow-load skeleton parity still needs a measured run.
- Fixture overlap covers the first posting and currency change, filtered reads during an edit, opposing clones, overlapping settlement, and manual recurrence retries. The complete D2 edit/delete race matrix and automated versus manual recurrence overlap still need fixture evidence. Additional G2 typed exclusions, cross-workspace source independence and rejected-row HTTP claim checks are partially covered by service-level and route tests.

## Build recovery · 2026-12-15

- **Candidate reconciliation.** At recovery entry, HEAD remained `e904d2f523e8722bba34346d1ecc44c631093f98`. The complete tracked working diff, migration 0057 and ledger module matched all three frozen hashes recorded above exactly. Recovery changed only `lib/money-ledger-db.test.ts`, `lib/http-idempotency-route.test.ts`, `e2e/money-ledger.spec.ts` and this log. Production code, migration, real data and Git history were not changed.
- **Disposable environment.** The parent restored the existing PostgreSQL 18 container on port 55491 with separate 0057 and 0056 fixture databases, plus the frozen production build at `http://localhost:3302`. Commands sourced the private fixture environment file and aliased `MONEY_LEDGER_TEST_ADMIN_URL` to its explicit owner URL. Credentials and authentication cookies are not included in this log.
- **Current integration suite.** `node --import tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts` passed 30 checks with two deliberate 0056-only skips on 0057. Evidence: `/private/tmp/my-apps-ledger-recovery-db-full.log`. The previously recorded 0056 run remains separate upgrade evidence; skipped upgrade checks are not claimed as current-database passes.
- **D2 follow-up.** The two focused D2 cases passed. The added matrix observes the competing writer waiting on the exact advisory lock, then verifies edit→delete, delete→delete and delete→edit, opposite transfers and changing A→B into C→A. It checks each account separately and verifies rollback after a pair update. Evidence: `/private/tmp/my-apps-ledger-recovery-d2.log`.
- **D2 mid-write rollback.** A later focused run installs a temporary fixture trigger that fails only the incoming leg update for the fixture workspace. The real service throws with the injected PostgreSQL error as its Drizzle cause. Both legs retain 120 and balances retain 690/430/380. The trigger is dropped in `finally`. An initial check incorrectly matched the outer Drizzle message; checking the actual database cause corrected that test assertion without changing production code. Evidence: `/private/tmp/my-apps-ledger-recovery-d2-midwrite.log` (one pass).
- **D4 automatic/manual overlap.** The new case verifies the separate maintenance login uses `money_cron` while scanning, observes both automatic and manual posting calls behind the same workspace lock, then checks one occurrence, one +20 balance change and `SLOT_CHANGED` on retry. Evidence: `/private/tmp/my-apps-ledger-recovery-cron.log` (one pass).
- **G2 tenant scope.** The expanded focused case passes identical source IDs in two workspaces independently. An account from the other workspace is rejected without changing either balance or retaining the attempted source key. Evidence: `/private/tmp/my-apps-ledger-recovery-g2.log` (one pass after the full run).
- **G2 reject before claim.** `pnpm exec tsx --experimental-test-module-mocks --import ./scripts/test-env.mjs --test lib/http-idempotency-route.test.ts` passed 14 cases. The expanded route case rejects wrong/missing platform, forged source, invalid exclusion type, extra fields, 10,001 exclusions and absent-row exclusions before a claim. Evidence: `/private/tmp/my-apps-ledger-recovery-route.log`.
- **Browser diagnosis and corrections.** The parent's first frozen production run passed 10 of the original 13 cases. ZIP selection happened before its React handler retained the file; bounded re-selection now waits for enabled Preview and preserves every real restore assertion. The parent's focused ZIP/G1 rerun passed both. CSV parsing succeeded through the actual GraphQL response; the initial fixture supplied raw account UUIDs without the wizard's required value mapping. Using existing account names exercises its documented automatic name match. CSV then passed in the worker's focused run and independently in the parent's focused run. The explicit form exposes Notes through its existing **Show more information** button; the test now opens it and checks persisted count and balances after retry and a new intention. None of these test corrections change production behavior or the required money assertions.
- **Browser load isolation.** Combined browser runs reached the fixture server's default 60 GraphQL requests/minute. The parent increased only the disposable server's test traffic limits before the final suite. Product defaults remain unchanged. An overlapping selection/form run was stopped before that fixture restart; it is not pass evidence.
- **Recovery checks.** `pnpm typecheck` and `git diff --check` passed. `pnpm lint lib/money-ledger-db.test.ts lib/http-idempotency-route.test.ts e2e/money-ledger.spec.ts` passed without warnings. Calling ESLint directly first missed the repository's required TypeScript 6 preload; using the repository script resolved that tooling issue. Logs: `/private/tmp/my-apps-ledger-recovery-typecheck.log`, `/private/tmp/my-apps-ledger-recovery-lint.log`.
- **Recovery test fingerprints before final browser run.** Tracked diff SHA-256 `79a7dde9ebb2a39c0fcf8b8c58e6288902bb490a0e36090d286a9000dd29ef3e`; DB test `daf412d54767e0af2ca37266461c7718ac10d06a5d20fe417675478984703004`; browser test `c687c74432fc31d87f0b3870de8cbdefdeb9879a2b9209cfd948968769fe9c40`; route test `8013eb018503f5e4bd234490f39d1fbde7be93c75986b603a159bac200db7a6d`. Migration and ledger module still match their frozen hashes.

### Checks pending at the start of final build verification

- The parent's final browser run must confirm the explicit form's persisted retry assertions and the added cross-page transfer selection case, along with the other current browser cases.
- A measured slow-load skeleton/CLS check is still unpaid. Both light desktop and dark mobile U1 checks are included in the browser suite.
- `AnalyticsTransactionsTable` has no mounted consumer in `app/` or `components/` (only its definition, skeleton and tests reference it), so its second-table browser scenario is UI-unreachable in the current app. The active transaction stream has a new cross-page browser case. This is a coverage limit, not a passing browser assertion for the unused table.

### Final build checks

- **U2 cross-page selection GREEN.** The frozen production app exposed Select under **Filters & actions**. A second run reached selection mode, but Playwright timed out clicking a screen-reader-only checkbox input. The browser test now uses the Space key and asserts that each leg becomes checked on its own page. The focused rerun passed in 4.5 seconds, sent one GraphQL delete for the pair, and confirmed both restored balances. Evidence: `/private/tmp/my-apps-ledger-select-keyboard`.
- **Current transaction views.** `node --import tsx --import ./scripts/test-env.mjs --test components/money-transaction-stream.test.ts components/money-command-center.test.ts` passed 37 tests. The route wiring assertion confirms that all ledger presets use `MoneyTransactionStream` and the old table is unmounted. Both components still use the same pair deduplication helper.
- **Slow Accounts load RED.** The isolated PostgreSQL 18 fixture held `money_account` for 1.8 seconds during a hard navigation. Chromium painted both Money layout and Settings loading states. The probe then held the real `MoneyListAccounts` request until the visible form painted. Releasing that read replaced the form and moved the name input down 465 pixels at both 1280×900 light (320.75 to 785.75) and 390×844 dark (323.5 to 788.5). Chromium reported zero CLS entries in both runs even though the replacement visibly moved the form. Evidence: `/private/tmp/my-apps-ledger-layout-probe.log` on the frozen production build. Both new `U1-slow` browser cases failed on the same missing row and measured displacement using `pnpm exec playwright test e2e/money-ledger.spec.ts --grep U1-slow` on the same candidate. Evidence: `/private/tmp/my-apps-ledger-accounts-slow-red.log`.
- **Accounts correction.** The first render now uses the existing ledger bootstrap accounts while the page's real list request refreshes them. The refreshed rows are scoped to the current workspace. `pnpm typecheck`, scoped lint on the Accounts component and browser suite, `git diff --check`, and the production build passed. The tracked working diff from `e904d2f` is SHA-256 `afff328a28dbce2e280af1dd887e707ec0b0a27ecc69b6333b53adc6fdeafcc2`. The Accounts component SHA-256 is `bf927919e9328eddd2dcbbcf5786314bb7d7b43c8631b8a6719c27e3febebd14`. The browser suite SHA-256 is `be3968df77df523dc93e1f04b9dec694e0ecc3970ec4007c7e0b861d6b515634`.
- **First rebuilt browser run.** Chromium passed the first 10 cases, including both slow Accounts cases and the U2 cross-page case. The remaining six stopped at workspace creation after hitting the default limit of 10 create calls per minute. The parent restarted only the disposable fixture server with `WORKSPACE_CREATE_RPM=120` for a complete run. Evidence: `/private/tmp/my-apps-ledger-prod-layout-final`.
- **Current production verification GREEN.** The webpack production build exited 0. Against the rebuilt app at `http://localhost:3302`, `pnpm exec playwright test e2e/money-ledger.spec.ts --timeout 240000 --output /private/tmp/my-apps-ledger-prod-16` passed all 16 Chromium cases in 1.2 minutes. The test server used disposable limits of 120 workspace creates and activates, 600 GraphQL requests, and 120 imports per minute. The two slow Accounts cases checked that seeded rows are visible during the blocked reads and the name input does not move after they complete, in light desktop and dark mobile. The active transaction stream tested both transfer legs across pages. The old table has no browser entry point, as confirmed above.

## Smoke

- **Slow-load measured GREEN.** The fixture probe painted both loading states after a 1.8-second database hold. Releasing the delayed account list left the name input unchanged at Y=785.75 in light desktop and Y=788.50 in dark mobile. Chromium recorded no layout shifts in either run.
- **Independent Smoke GREEN.** `zsh /private/tmp/my-apps-ledger-smoke.hf1UNm` exited 0 (`3 passed (7.1s)`), output path `/private/tmp/my-apps-ledger-independent-smoke`:
  - `U1-large saves a 3,000,000,000 VND opening balance` (2.1s)
  - `U2 edits and deletes a transfer opened from its incoming leg` (3.8s)
  - `G1 HTTP statement replay returns the original status and exact counts` (252ms)
- **Independent Smoke Rerun GREEN (Gemini 4 Hydrogen Medium).** `zsh /private/tmp/my-apps-ledger-smoke.hf1UNm` exited 0 (`3 passed (6.4s)`):
  - `U1-large saves a 3,000,000,000 VND opening balance` (1.7s)
  - `U2 edits and deletes a transfer opened from its incoming leg` (3.9s)
  - `G1 HTTP statement replay returns the original status and exact counts` (255ms)

**Result:** smoke-pass

**Smoke source:** Smoke-Task

## Fix-review verification

- **RED on the frozen candidate.** On PostgreSQL 18 at 0057, `node --import tsx --import ./scripts/test-env.mjs --test --test-name-pattern 'C2-review|F1 GraphQL' lib/money-ledger-db.test.ts` showed that account creation did not reject the USD fallback in a workspace with a funded, archived VND account. Against the old build at port 3302, `pnpm exec playwright test e2e/money-ledger.spec.ts --grep U1-review` reproduced the successful GraphQL account creation where the browser test expected `CONFLICT/MIXED_CURRENCY`. Evidence: `/private/tmp/my-apps-ledger-review-browser.pxRs0v`.
- **GREEN on the rebuilt candidate.** `pnpm exec playwright test e2e/money-ledger.spec.ts --grep 'U1-review|U1 sets currency'` passed both Chromium cases. In the legacy case, the mutation left the workspace unchanged, the first-use dialog rejected USD and accepted VND, and the account form saved and displayed a 700 VND opening balance. The existing first-use test still sets currency in a fresh workspace and then blocks changing it after funding. Evidence: `/private/tmp/my-apps-ledger-fix-browser.log`.
- **GREEN on the dedicated 0057 PostgreSQL 18 fixture.** `node --import tsx --import ./scripts/test-env.mjs --test lib/money-ledger-db.test.ts` passed 35 tests and skipped two 0056-only cases. It covers the new guard, existing USD compatibility, the cTrader open position closing with 18 VND after conversion, both workspace cascades and account deletion restrictions, rollback after application and SQL errors in a cross-workspace operation, and equivalent omitted/false GraphQL retries. Evidence: `/private/tmp/my-apps-ledger-fix-db-green.log`.
- **Fixture corrections from the initial full run.** The cascade check now asserts the specific foreign keys that reject an individual account deletion. PostgreSQL 18 returned 23001 for the adjustment constraint. The existing D2 race fixture used obsolete transfer field names in its pre-commit snapshot assertion. It now compares the exact IDs under the documented and returned `fromAccountId` and `toAccountId` keys. The initial failures remain in `/private/tmp/my-apps-ledger-fix-db.log`.
- **Other checks.** `pnpm typecheck`, `pnpm lint lib/money-services/accounts.ts lib/money-services/workspace-money.ts lib/money-ledger-db.test.ts e2e/money-ledger.spec.ts`, `git diff --check`, and all five tests in `lib/money-ledger.test.ts` passed. The browser and database ran only against the disposable fixture.
- **Tested SHA-256.** `accounts.ts` `917c3ada7d48e122f26ce388d64971f737c6efd73a6eec4861debf31765d67b2`, `workspace-money.ts` `6d7b0fdd3550cbe86f7a6e903e3fea461b01816472c2d6040e70496486e7fcb8`, `money-ledger-db.test.ts` `9351f2e29649b3f01c3fa30908efde50da863f7400e8ad1b4a20203c34dc17fd`, and `money-ledger.spec.ts` `bc8f2003c68b09776d617f6d92a3f3591b571eda5fb4019f93df55863cfd6ccd`.
- **Fix-review result:** verify-pass

# Code Review Log — Unified `/money` 2036 Command-Center UI

## Adv

**Result:** `clean`

- **Command parsing edge cases:** `parseMoneyCommand` (`lib/money-command-parser.ts`) trims whitespace, matches exact commands (`a`/`account`/`accounts`, `c`/`category`/`categories`, `t`/`transaction`/`transactions`, `s`/`setting`/`settings`) case-insensitively, and requires `\s+` after `a`/`c` prefixes so natural-language strings like `"an uong 50k"` do not collide with `a <name>`.
- **Fallback safety:** Unmatched `a <query>` / `c <query>` inputs fall back to filtered `accounts` / `categories` views rather than misrouting to `add-transaction`.
- **Workspace switching & auth guard:** Queries are gated on `canRunMoneyQueries && workspaceReady && !workspaceSyncPending && Boolean(activeWorkspaceId)` in `components/money-command-center.tsx`, preventing stale-workspace flashes during workspace switches.
- **No security regressions:** All mutations use `moneyGraphQLRequest` with `MONEY_TRANSACTION_CREATE_MUTATION` and `MONEY_SET_ACTIVE_WORKSPACE_MUTATION`; no raw HTML or untrusted interpolation.

## Quality

**Result:** `clean`

- **Correctness:** All 8 command-center modes (`home`, `accounts`, `account-detail`, `categories`, `category-detail`, `transactions`, `settings`, `add-transaction`) are wired with `useTransition` for non-blocking view/filter updates, and `app/(shell)/money/(tabs)/page.tsx` preserves SSR `prefetchMoneyLedger` + `HydrationBoundary`.
- **Architecture & reuse:** `lib/money-command-parser.ts` reuses exported `matchBestByName` from `lib/money-nl-parser.ts` without duplicating matching logic; `MoneyCommandCenter` composes existing `MoneyLedgerSummaryStats`, `MoneyTransactionStream`, `MoneyWorkspaceSettings`, and `MoneyNLInputBar`.
- **Design system & skeleton parity:** Uses semantic tokens, `--radius-md` / `--radius-sm` concentric radii, `fx-press` / `fx-fade-in` / `fx-hit-40`, specific CSS transitions, and `tabular-nums`. `MoneyCommandCenterSkeleton` in `components/money-analytics-skeleton.tsx` and `app/(shell)/money/(tabs)/loading.tsx` mirror the centered `max-w-4xl` layout.
- **Performance:** Category distribution/budget queries only run in `categories` / `category-detail` modes; advanced filter lookups (`merchants`, `recurrenceTemplates`) load lazily via `onAdvancedFiltersNeeded`.
- **Non-blocking note:** Pressing `Enter` directly inside `#money-command-input` while in `add-transaction` mode does not submit; users submit via `MoneyNLInputBar`'s Save button or `Enter` inside its input. Acceptable for this iteration.

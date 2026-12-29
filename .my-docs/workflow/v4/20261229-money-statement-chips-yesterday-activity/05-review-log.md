# Code Review — Money statement month chips & yesterday-only Activity

**Result:** clean
**Reviewed revision:** `worktree:1e5d9b8853d487a674cde917b442ed2ec4b488a35d8affeb766cbc7e43af085f`
**Baseline:** `168d3fa803344c52fac618a68e216c1fe3a086ee` (`dirty:0`, `rev:7a1c00cbcc3aa454`)
**Mode / Profile:** `simple` / `lite` (`Has UI=yes`, `Has API=no`, `Has DB=no`, `Has auth/PII/schema=no`)

## Scope & product summary

Compared cumulative `git status --short` and `git diff` against baseline `168d3fa803344c52fac618a68e216c1fe3a086ee`, plus delta re-verify from `worktree:4493f5730c689c6b2bf1d5c2daacdeb0044760bbf660d1f91436cc7f3f88a86a` to `worktree:1e5d9b8853d487a674cde917b442ed2ec4b488a35d8affeb766cbc7e43af085f`. All 13 changed/added files match `owned_files` (`lib/money-statement.ts`, `lib/money-statement.test.ts`, `components/money-statement.tsx`, `components/money-statement.test.ts`, `components/analytics-empty-state.tsx`, `lib/money-ledger-presets.ts`, `components/money-transaction-stream.tsx`, `components/money-analytics-skeleton.tsx`, `app/(shell)/money/(tabs)/loading.tsx`, `components/money-command-center.tsx`, `components/money-command-center.test.ts`, `components/money-transaction-stream.test.ts`, `e2e/money-statement.spec.ts`), with zero edits outside `owned_files` (only the workflow run directory is untracked).

The only file changed since `worktree:4493f573…` is `e2e/money-statement.spec.ts`, which now captures `variables.filters` with `expect.poll` for `MoneyAnalyticsBudgets`, populates `workspace.categories` from the existing `categories` fixture, and mocks `MoneyFormLookups` so `/money/new` quick-entry assertions run cleanly without hitting the live backend. Production files and unit/component tests are unchanged from `worktree:4493f573…`.

## Adversarial

**Result:** clean
**Reviewed revision:** `worktree:1e5d9b8853d487a674cde917b442ed2ec4b488a35d8affeb766cbc7e43af085f`

Checked success, empty, invalid, boundary, focus/Escape, and caller-compatibility paths across the full diff:

- **Timezone safety (`M1`):** `formatStatementMonthChoice` in `lib/money-statement.ts` constructs `new Date(Date.UTC(year, monthIndex, 1))` and formats with `timeZone: "UTC"`, avoiding backward month shifts in positive UTC offsets. `moneyYesterdayBounds` uses local calendar `new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)` and handles month/year rollovers (`2027-01-01` → `2026-12-31`, `2026-03-01` → `2026-02-28`).
- **Input validation & duplicates:** `moneyStatementMonthChoices` validates `selectedMonth` against `STATEMENT_MONTH_RE`, ignores `null`/`undefined`/invalid strings, and appends out-of-window months only when absent from the 24-month list.
- **Read-only caller safety:** Sole read-only caller `components/investment-overview-page.tsx:45` omits `onChange`; `MoneyStatementPeriod` keeps `choices = []`, omits `MoneyChipSelect`, and preserves `w-max max-w-full`.
- **Keyboard, focus & Escape behavior:** `<details onKeyDown>` catches bubbled `Escape` from `type="search"` or chips, closes the disclosure, and returns focus to `monthButton.current`. Clicking a chip invokes `onChange(next); close();` synchronously, so `MoneyInlineChips`'s `useLayoutEffect` sees `activeElement !== body` and does not steal focus back.
- **`emptyState` forwarding compatibility:** All callers of `MoneyTransactionStream` with `emptyState` now forward `icon`, `accentChartIndex`, `tone`, and `secondaryAction`. Omitting fallback `"New transaction"` only applies when `emptyState` is explicitly provided; callers passing `undefined` keep the default `"New transaction"` link, and `MONEY_LEDGER_SPENDING.emptyState` keeps its `primaryAction` on `/money/transactions`.
- **No auth/API/DB/secrets surface:** Pure client/SSR UI and query-parameter construction only; no new network endpoints, storage writes, or untrusted HTML sinks.
- **Delta E2E fixture check (`e2e/money-statement.spec.ts`):** `MoneyAnalyticsBudgets` guards `if (variables?.filters)` before pushing and polls with `expect.poll` so client refetch timing cannot race; `workspace.categories` reuses the existing local `categories` fixture; `MoneyFormLookups` returns deterministic in-memory arrays (`moneyAccounts`, `moneyCategories`, `moneyMerchants`, `moneyTopAmounts: []`, `moneyTags: []`). No hidden skips or weakened assertions.

No Critical or Major issues found.

## Quality

**Result:** clean
**Reviewed revision:** `worktree:1e5d9b8853d487a674cde917b442ed2ec4b488a35d8affeb766cbc7e43af085f`

Checked compliance with `01-idea.md#playback-1`, `03-design.md`, `04-tasks.md` (`T1`–`T6`), `03a-design-review-log.md` (`M1`, `M4`), `docs/DESIGN_GUIDE.md`, and `AGENTS.md`:

- **Requirements & design alignment:**
  - `lib/money-statement.ts`: exports `moneyStatementMonthChoices`, `moneyYesterdayBounds`, `moneyYesterdayActivityQuery`, `MONEY_YESTERDAY_ACTIVITY_EMPTY`, and reuses `STATEMENT_MONTH_RE` in `moneyStatementMonth`.
  - `components/money-statement.tsx`: renders `MoneyChipSelect` (`aria-label="Statement month"`, `required`) inside `w-[min(24rem,100%)]` with no hardcoded breakpoints and preserves `aria-label` on `<summary>`.
  - `components/analytics-empty-state.tsx` & `lib/money-ledger-presets.ts`: adds `"achievement"` icon (`strokeWidth={1.5}`) and `tone?: "default" | "achievement"` using semantic `--accent`, `--surface`, `--border` tokens and deterministic ternary border/icon-ring classes (`M4`).
  - `components/money-transaction-stream.tsx`: forwards full `emptyState` and adds `skeletonGroupCount = 2`.
  - `components/money-analytics-skeleton.tsx` & `app/(shell)/money/(tabs)/loading.tsx`: adds `groupCount = 2` default and passes `groupCount={1}` on `/money` route loading.
  - `components/money-command-center.tsx`: scopes Activity `MoneyTransactionStream` to `yesterdayActivityQuery`, `MONEY_YESTERDAY_ACTIVITY_EMPTY`, and `skeletonGroupCount={1}` (with `!accountReady` `groupCount={1}`), while keeping `budgetsQuery`, `MoneyStatementTotals`, `View all`, and `detailReturnTo` on the selected month (`applied`).
- **Design system & a11y:** Semantic tokens survive light/dark mode; outer surfaces use `rounded-[var(--radius-md)]` and nested controls use `rounded-[var(--radius-sm)]` (pre-existing shared `moneyQuickPickGroupCls` noted as `M2`); `role="status"` on empty state, `role="group" aria-label="Statement month"` and `aria-pressed` on chips, `aria-label="Search statement month"` on search input, `fx-press`/`IconSwap` reused from existing primitives, `fx-fade-in`/`fx-stagger-children` CSS-only animations, no transition shorthands added, skeleton parity aligned to 1 group on `/money`.
- **Tests (`T1`–`T6`):** Pure unit tests cover `moneyStatementMonthChoices` (24-month window, older append, no duplicates, invalid inputs) and `moneyYesterdayBounds`/`moneyYesterdayActivityQuery` (rollovers, timezone-independent ISO bounds, `excludeAccountTypes`, `MONEY_YESTERDAY_ACTIVITY_EMPTY`). Component tests cover `MoneyStatementPeriod` SSR markup (interactive + read-only), `AnalyticsEmptyState` achievement vs default tone, `MoneyTransactionStream` forwarding, `MoneyTransactionStreamSkeleton` `groupCount`, `MoneyTabsLoading` single-group output, and `MoneyCommandCenter` Activity vs budgets/totals wiring. `e2e/money-statement.spec.ts` covers `UI-1` and `UI-2` at 320px including Escape focus return, month switch, yesterday query bounds, selected-month budget bounds, and zero-spend achievement state.

### SOLID (built-in checklist)

| Principle | Verdict | Reason |
|---|---|---|
| S | Pass | Date/query helpers stay pure in `lib/money-statement.ts`; rendering stays in existing components. |
| O | Pass | `tone` / `icon` / `groupCount` / `skeletonGroupCount` extend existing components without breaking callers. |
| L | Pass | Default prop values (`tone="default"`, `groupCount=2`, `skeletonGroupCount=2`) preserve existing caller behavior. |
| I | Pass | Optional props only; read-only `MoneyStatementPeriod` callers omit `onChange` cleanly. |
| D | Pass | `moneyStatementMonthChoices`, `moneyYesterdayBounds`, and `moneyYesterdayActivityQuery` accept explicit `now: Date`. |

**Overall SOLID:** Pass

### Minor

- **Minor** `e2e/money-statement.spec.ts:66,99` — Pre-existing hardcoded `2026-12` URL and new `November 2026` button click assume the current calendar date stays within 24 months of late 2026 (whereas `yesterdayFrom`/`yesterdayTo` are computed dynamically). If run in a later year without Playwright clock mocking, selecting `"November 2026"` directly from the quick picks would fail.
  - **Evidence** — `gotoAppPath(page, "/money?month=2026-12")` and `monthGroup.getByRole("button", { name: "November 2026" }).click()`.
  - **Fix** — Follow-up optional cleanup: derive the tested month/previous month from `now` or install `page.clock` in the spec.
- **Minor** `components/money-command-center.test.ts:70` — New `MoneyCommandCenter` assertion uses regex matching on `commandCenterSrc` for wiring verification (consistent with the rest of the file's existing pattern) rather than rendering `MoneyCommandCenter` directly; behavioral verification relies on `T6` (`e2e/money-statement.spec.ts`).
  - **Evidence** — `assert.match(activitySrc, /filterQuery=\{yesterdayActivityQuery\}/)` in `components/money-command-center.test.ts`.
  - **Fix** — Keep as-is while `e2e/money-statement.spec.ts` remains the behavioral check for `/money` wiring.

### Pre-existing notes carried forward (non-blocking)

- `M2`: Shared `moneyQuickPickGroupCls` uses `text-xs` and `rounded-[var(--radius-md)]` inside `MoneyStatementPeriod`'s panel (out of scope).
- `M3`: `MoneyTransactionStream` retains UTC date bucketing (`lib/money-stream-group.ts`) as scoped.
- `M5`: `yesterdayActivityQuery` anchors to mount day across midnight, matching existing `monthFilterQuery`.
- `M6`: Pre-existing Safari/macOS `onBlur` caveat in `components/money-inline-chips.tsx:92`.

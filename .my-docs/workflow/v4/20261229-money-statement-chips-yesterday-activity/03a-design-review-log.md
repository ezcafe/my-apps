# Design review (overall)

**Result:** clean
**Review inputs:** `ab385c8e64ea86e920b8d045d6d0d11dc8983a9712dc4e4d51ae26ca45aff7c8`
**Mode / Profile:** `simple` / `lite` (`Has UI=yes`, `Has API=no`, `Has DB=no`, `Has auth/PII/schema=no`)
**API contract review:** skipped (`Has API=no`; no `03a-api-contract-review.md` created per `design-verify-phase`)
**DB design review:** skipped (`Has DB=no`; no `03a-db-design-review.md` created per `design-verify-phase`)
**Grill bar:** met (`02b-grill.md` `Result: frontier-empty`; `D1`–`D5` resolved; `01-idea.md#playback-1` settled `1A, 2A, 3A`)

## Verified design claims

- **`MoneyStatementPeriod` (`components/money-statement.tsx`):** Exists with `{ from, to, onChange?, label?, scope? }`, `<details>` disclosure with `Escape` -> `close()` focusing `monthButton.current`, and `UTC` `Intl.DateTimeFormat` month label. Sole read-only caller is `components/investment-overview-page.tsx:45` (`onChange` omitted), which remains safe.
- **`MoneyChipSelect` / `MoneyInlineChips` (`components/money-chip-select.tsx`, `components/money-inline-chips.tsx`):** Supports `aria-label`, `items`, `value`, `onSelect`, `required`. Uses `QUICK_PICK_N = 5`, preserves selected IDs outside the top 5 via `visibleMoneyChipItems`, skips `onSelect` when `choice === value`, and shows `<Input type="search" aria-label="Search statement month">` when `allItems.length > 5`.
- **Disclosure width & focus/Escape behavior:** `w-[min(24rem,100%)]` resolves against the full-width `relative` parent row (`~288px` at 320px viewport, `24rem` on desktop) with no hardcoded breakpoints and zero horizontal overflow (`min-w-0`, `flex-wrap`, `truncate`). Pressing `Escape` inside `<input type="search">` bubbles to `<details onKeyDown>`, calls `close()`, focuses `<summary>`, and triggers `stopBrowsing` in `MoneyInlineChips` to clear search state. When a chip is clicked, `close()` focuses `<summary>` synchronously so `MoneyInlineChips`'s `useLayoutEffect` sees `activeElement !== body` and does not steal focus back.
- **`MoneyCommandCenter` decoupling (`components/money-command-center.tsx`):** `homeFilterQuery` (selected month) stays wired to `budgetsQuery:327`, `statementTotalsQuery:652` stays on `applied`, `View all:689` stays on `moneyStatementLedgerHref(applied.fromDate.slice(0, 7))`, and `app/(shell)/money/(tabs)/page.tsx:44` keys `MoneyCommandCenter` by `JSON.stringify(location)` so month changes remount cleanly.
- **`AnalyticsEmptyState` & `MoneyTransactionStream` (`components/analytics-empty-state.tsx`, `components/money-transaction-stream.tsx`, `lib/money-ledger-presets.ts`):** `MoneyTransactionStream:639-650` currently drops `icon`, `accentChartIndex`, and `secondaryAction` and forces `"New transaction"` when `primaryAction` is omitted. Forwarding full `emptyState` (and omitting fallback CTA when `emptyState` is supplied) matches the design. `MONEY_LEDGER_SPENDING.emptyState` stays intact for `/money/transactions`, `lib/money-cold-path-copy.test.ts`, and `lib/money-section-primary-cta.ts`. `components/analytics-transactions-table.tsx:566` stays compatible with optional `tone?`.
- **Light/dark semantic tokens (`app/globals.css`):** `tone="achievement"` uses `--accent`, `--surface`, `--border`, `--foreground`, and `--muted` (`#0f766e` / `#ffffff` light, `#2dd4bf` / `#1a1a1a` dark); contrast meets WCAG AA in both themes.
- **Skeleton parity (`components/money-analytics-skeleton.tsx`, `app/(shell)/money/(tabs)/loading.tsx`):** `MoneyTransactionStreamSkeleton` currently hardcodes `[0, 1]`. Adding `groupCount = 2` keeps existing callers unchanged while `groupCount={1}` aligns `/money` Activity loading with a 1-day list / `min-h-[180px]` achievement panel.
- **Auto-discovery (`scripts/run-unit-tests.mjs`):** Automatically collects `*.test.ts` under `lib`, `components`, `db`, and `features` — no static registration change required.
- **Local yesterday bounds (`lib/analytics-build-query.ts`):** `dateRangeParams` maps local `YYYY-MM-DD` to local start/end ISO strings (`00:00:00.000`–`23:59:59.999`).

## Findings (non-blocking Minor notes)

| ID | Severity | Area | Finding & recommendation |
|----|----------|------|--------------------------|
| `M1` | Minor | `lib/money-statement.ts` (`moneyStatementMonthChoices`) | Format each month label using `new Date(Date.UTC(year, monthIndex, 1))` (or `new Date(`${id}-01T00:00:00Z`)`), **not** `new Date(year, monthIndex, 1)`. In positive UTC offsets (e.g. UTC+7 for VND users), formatting a local-midnight `Date` with `timeZone: "UTC"` shifts `"December 2026"` back to `"November 2026"`. |
| `M2` | Minor | `03-design.md` vs `lib/money-quick-pick-chip-cls.ts` | `03-design.md` states `zero text-xs`, but reused `MoneyChipSelect` -> `MoneyInlineChips` -> `MoneyPickerOption compact` applies pre-existing `moneyCompactChipCls` (`text-xs`, `min-h-8`) and `quickPickGroupCls` (`rounded-[var(--radius-md)]` nested inside `MoneyStatementPeriod`'s `rounded-[var(--radius-md)]` panel). Pre-existing shared primitive debt — keep out of scope for this task unless the user explicitly wants shared chip restyling, and do not describe `MoneyChipSelect` as zero `text-xs`. |
| `M3` | Minor | `components/money-transaction-stream.tsx:294` & `lib/money-stream-group.ts` | Explicitly acknowledged in `02-analysis.md` / `03-design.md`: `todayKey` uses UTC (`new Date().toISOString().slice(0, 10)`), so near UTC midnight in non-UTC timezones a local-yesterday row can render under the `"Today"` group header instead of `"Yesterday"`. Keep `lib/money-stream-group.ts` unchanged as scoped. |
| `M4` | Minor | `components/analytics-empty-state.tsx:76` | When implementing `tone="achievement"`, replace `iconBgClass(accentChartIndex)` and `ring-border` via ternary (not trailing `cn()` override ambiguity) and replace `border-dashed border-border` with the solid hairline accent-tinted border so Tailwind specificity is deterministic in both themes. |
| `M5` | Minor | `components/money-command-center.tsx` (`useMemo`) & `app/(shell)/money/(tabs)/page.tsx` | `yesterdayActivityQuery = useMemo(() => moneyYesterdayActivityQuery(), [])` stays anchored to mount day if a tab remains open past local midnight (same pattern as `monthFilterQuery` on line 306). Also `prefetchMoneyLedger` on `page.tsx:36` still prefetches full current-month transactions (matching `money-command-center.test.ts:113`), which warms bootstrap/lookups but misses `yesterdayActivityQuery`'s query key. Both are harmless. |
| `M6` | Minor | `components/money-inline-chips.tsx:92` | Pre-existing Safari/macOS caveat: clicking a chip inside search results can fire `onBlur` with `relatedTarget === null` if buttons are not focused on mousedown. Works in Chromium/Playwright; no change required here. |

## Release and operational evidence

N/A — no API, database migration, auth, or deployment changes.

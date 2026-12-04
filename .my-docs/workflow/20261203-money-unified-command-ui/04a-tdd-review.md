Result: clean

# TDD Plan Review — Unified `/money` 2036 Command-Center UI

- **Stage:** `tdd-review`
- **Source:** [04-tasks.md](04-tasks.md) · [03-design.md](03-design.md)
- **Runner compatibility:** Verified against `scripts/run-unit-tests.mjs` — both planned test files use `.test.ts` under `lib/` and `components/` with `node:test`, `node:assert/strict`, and `react-dom/server` (`renderToStaticMarkup`).

## Review of Planned Tests

1. **Unit tests (`lib/money-command-parser.test.ts`):**
   - **Covered:** Empty input (`home`), exact navigation commands (`a`/`account`/`accounts`, `c`/`category`/`categories`, `t`/`transaction`/`transactions`, `s`/`setting`/`settings`), entity detail matching (`a <name>`, `c <name>` including Vietnamese diacritics via `matchBestByName`), and natural-language fallback (`add-transaction`).
   - **Edge cases to include during Red phase:**
     - Whitespace-only input (`"   "`) → `home`, and case-insensitive / trimmed commands (`"  A Checking  "` → `account-detail`, `"CATEGORIES"` → `categories`).
     - Unmatched entity query (`a unknown-xyz`, `c unknown-xyz`) → `{ mode: "accounts", query: "unknown-xyz" }` / `{ mode: "categories", query: "unknown-xyz" }` (filtered list, never misclassified as `add-transaction`).

2. **Component / SSR & Skeleton parity tests (`components/money-command-center.test.ts`):**
   - **Covered:** `MoneyCommandCenter` renders centered command bar (`max-w-4xl`), all 4 quick-jump chips (`Accounts`, `Categories`, `Transactions`, `Settings`), and `MoneyCommandCenterSkeleton` parity.
   - **Details to assert during Red phase:**
     - `MoneyCommandCenterSkeleton` renders with `max-w-4xl`, command bar skeleton, 4 chip skeletons, hairline summary strip skeleton, and transaction stream skeleton.
     - `app/(shell)/money/(tabs)/loading.tsx` renders `MoneyCommandCenterSkeleton`, and `app/(shell)/money/(tabs)/page.tsx` renders `MoneyCommandCenter`.

3. **Verification commands:**
   - `pnpm test`, `pnpm typecheck`, `pnpm lint` — all match `package.json`.

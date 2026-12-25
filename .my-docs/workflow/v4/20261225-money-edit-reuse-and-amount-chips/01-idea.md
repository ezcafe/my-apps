# Idea & confirmed scope

## Original request
> update my-apps, when click on Edit button in transaction details page, reuse the UI and components of money/new.
> In money/new, below Amount field, add '000' and '000.000' chips components, click on it will auto fill '000' or '000.000' to Amount field

## Confirmed decisions {#playback-1}
1. **Option 1A (Edit flow & reuse scope):** Extract the `/money/new` quick-add form fields (`Amount` hero input + `'000'`/`'000.000'` chips + `Description` + `MoneyNLInputBar statementEntry`) into a shared component. Clicking **Edit** on `/money/transactions/[id]` switches that page directly into edit mode using the shared form (with Save / Cancel / Delete). Also reuse the same shared form inside `TransactionEditForm` for `/money/transactions?edit=<id>` and the edit modal so all edit surfaces stay consistent.
2. **Option 2A (`'000'` / `'000.000'` chips):** Always show the `'000'` and `'000.000'` chips below the `Amount` field when currency is `VND`. Clicking appends `"000"` or `"000000"` to the current digits using `appendVndAmountSuffix` and formats with `formatMoneyEntryAmount`. Disabled (or no-op) when `Amount` is empty.
3. **Review policy:** Same-family balanced fresh-session review (`Gemini Helium` author, `Gemini Hydrogen` reviewer).

User reply: `1A, 2A, approve same-family balanced review`

## Constraints & boundaries
- **Has UI / API / DB / auth/PII/schema:** `yes | no | no | no`
- **Design system:** Follow `docs/DESIGN_GUIDE.md` (semantic tokens, concentric `--radius-sm`/`--radius-md`, `fx-press`, transition specificity, light/dark parity, skeleton parity).
- **Pre-existing dirty worktree:** Preserve existing uncommitted changes in `components/money-command-center.tsx`, `components/money-transaction-stream.tsx`, and other modified files. Do not revert or overwrite unrelated hunks.
- **TDD & tests:** Update unit tests and affected E2E test (`e2e/money.spec.ts` around `/money/transactions/[id]` Edit flow if behavior changes per Option 1A).
- **Endpoint:** Local completion (no commit/push/PR requested).

Result: confirmed

# Design

**Result:** done

## Option A — shared statement layout

Use one small layout component plus shared section and row styles for the two new homes. For example, a `StatementHome` with a centered `max-w-4xl` container and 48px section gap places the loan balance and investment results on the same visual baseline. Each page owns its data, labels, and actions.

- **Pros** — Matches Money home’s structure, reduces duplication between live and loading views, and keeps feature-specific calculations local.
- **Cons** — Adds one reusable display component. The investment preview needs a way to supply a return link to the shared ledger row.

## Option B — independent home layouts

Build each new page with its own statement markup. For example, both features would declare their own `mx-auto w-full max-w-4xl` frame and 48px section gap, then copy those choices into their respective skeletons.

- **Pros** — Feature files are self-contained and can diverge easily.
- **Cons** — Repeats layout and skeleton details across four paths and makes drift more likely.

## Recommendation

Choose A. Use the same centered width, lead amount scale, vertical spacing, plain surface, short sections, and ruled rows as Money home. Share the minimum markup needed between Loans, Investments, and their loading versions. Money home is the reference and can continue using its existing composition.

### Loans

- Lead with **Remaining**, the prominent balance plus currency, and a quiet **Monthly obligation** line. Show overdue or due-soon context as quiet status text, without duplicating a banner and summary count.
- Follow with **Your loans**. Keep active and paid-off loans reachable with a compact filter. Keep the same due-first sort. Use one wrapping row per loan at every viewport size with its next date or status, name, and currency-correct remaining balance. Link each row to its existing detail and payment workflow.
- Keep the shell **Add loan** action and a concise creation prompt for a genuinely empty workspace. Use an inline empty message for a filter with no matches. Preserve retry and due reminders.

### Investments

- Lead with **Results**, a visible period, the primary amount with currency, and quiet **Open notional** and **Realized P&L** lines. The current Results range continues to mean net cash flow.
- Place **Activity** next. Show up to five recent rows using Money’s date, description, and signed amount pattern. Preserve the investment-only query scope even when no investment accounts exist. **View all** opens `/money/transactions` with the exact date range and eligible investment account IDs; hide it while IDs are unknown or empty. Detail links return to the Investments home. Keep the shell **Add activity** action.
- Keep **Holdings** and **Open positions** in compact flat sections below Activity. A holding row shows instrument and amount with its own currency. Retain instrument management and close-position actions through their existing targets, with no nested interactive elements.

### Loading, errors, and layout

Use the same centered frame, sections, summary spacing, and row columns for both route and in-page loading states. Accessible labels describe each loading region. Loading placeholders reserve the lead amount height. Use the same semantic tokens as Money home. Use one flexible layout from 320px to wide desktop, with wrapping for names and amounts, 44px or larger hit areas, and working keyboard focus in light and dark themes. Show local errors with retry independently of available sections.

### Existing contracts

No server, workspace, schema, or auth changes. Keep existing SSR seed and client query keys aligned. Prefer existing scope options, money formatting, date formatting, status logic, and empty-state components. The Money detail return resolver may accept the exact existing Investments home pathname using the same origin validation; test the allowlist against arbitrary destinations. The compact statement ledger format may accept a per-page detail return destination with the current Spending behavior as its default. No new route or menu entry.

## Proposed Has

UI yes, API no, DB no, auth/PII/schema no.

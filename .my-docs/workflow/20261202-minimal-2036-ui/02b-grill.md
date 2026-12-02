# 02b — Grill

- **Result:** `frontier-empty`

## Round 1 — Frontier Questions & User Answers

❓ **Q1** - **Theme preset strategy (`app/globals.css`)**: Should we add a new `2036` style preset (`data-style="2036"`, defaulting to `2036` dark-first with a clean light-mode counterpart) alongside `quiet` so users can switch back in `/settings` — or overwrite the `quiet` tokens directly?

- **Answer:** Add `data-style="2036"` as default preset (keeping `quiet` selectable in `/settings`).

---

❓ **Q2** - **Classic charts on `/money/insights`**: Below the new Predictive Horizon scrubber chart and 3 hairline insight cards (`Cash-Flow Guardrail`, `Debt Velocity`, `Portfolio Drift`), should we keep existing `@visx` breakdowns (category spend, income vs expense, Sankey flow) collapsed behind a minimal **"More breakdowns"** disclosure — or remove them from `/money/insights`?

- **Answer:** Keep existing `@visx` breakdowns collapsed behind a minimal **"More breakdowns"** disclosure on `/money/insights`.

---

❓ **Q3** - **Inline row expansion on `/money` (`/money/transactions`)**: When a user taps a transaction row to expand it inline (no modal), should the expanded panel include a subtle **"Full edit"** link to the existing `/money/transactions/[id]` page alongside quick actions — or handle all edits inline only?

- **Answer:** Include a subtle **"Full edit"** link to `/money/transactions/[id]` alongside quick inline actions in row expansion.

---

❓ **Q4** - **Money settings sub-routes on `/money/settings`**: Should the 2036 single-column hairline sheet on `/money/settings` keep compact navigation rows to the existing Money entity sub-pages (Accounts, Categories, Budgets, Recurrence, Rules, Merchants, Tags, CSV Import) alongside the new `Autonomous Rules & Preferences` toggles/sliders?

- **Answer:** Keep compact hairline rows linking to existing Money entity sub-pages (Accounts, Categories, Budgets, etc.) on `/money/settings`.

## Design Tree Status

- All frontier decisions are settled. No further open questions remain.

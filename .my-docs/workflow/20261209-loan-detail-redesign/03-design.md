# Design

**Result:** done

## Option A — Flat statement page

Use the home page's order and density across the entire detail page. Example structure:

```text
Outstanding balance | Monthly payment | Total paid | Progress
Loan terms and projected payoff
Payment due soon · Installment #3 · 12 Dec · ₫5,000,000    Pay
Payment schedule                                    All / Upcoming / Paid
Installment table or narrow rows
Payoff progress
```

- **Pros** Uses the familiar Loans home hierarchy, puts the next action above the schedule, and keeps a natural reading order when the row wraps.
- **Cons** The action row needs a matching skeleton and careful wrapping for long formatted amounts.

## Option B — Summary with a dedicated payment card

Use the existing summary and give payment a separate full-width panel. Example structure:

```text
Outstanding balance | Monthly payment | Total paid | Progress
[Payment due soon]
[12 Dec · Installment #3              ₫5,000,000]
[Pay]
Payment schedule                                    All / Upcoming / Paid
Payoff progress
```

- **Pros** Gives the amount and payment action more room.
- **Cons** Adds vertical space before the schedule and repeats the current callout shape.

## Recommendation

Use Option A. Reuse statement summary tokens, `MoneyStatusStrip` where its semantics fit, quick picks, and the existing table primitives. Put the summary before its compact loan terms. Use clear urgency text and semantic tokens for overdue and due soon. Fully paid loans get a short completion message and no next-payment action. Keep the existing payment and management controls, chart behavior, and full schedule data. Use a sharp table surface, local container queries for schedule rows, and no new viewport breakpoints. Keep route and client skeletons on the same stack and match table and chart fallbacks. Apply the repo design guide and read installed Next.js loading docs before changing code.

## Proposed Has

UI yes. API no. DB no. Auth, PII, and schema no.

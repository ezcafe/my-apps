# Loan detail redesign

## Intent

Make opening a loan feel like a natural continuation of the Loans home page. Rebuild the detail layout around the questions someone has when opening a loan: how much is left, when is the next payment, and what has already been paid.

## Goals

- Follow the home page's compact summary, short status line, and clean table with filters.
- Make the next payment and its action easy to find. Give the installment schedule and payoff progress a clear place on the page.
- Keep the existing payment, editing, and loan management flows available, including for paid-off loans.

## Scope

The loan detail route and its loading states are in scope. Existing queries, payment calculations, APIs, storage, and access checks are the basis for the new presentation.

## Constraints

Use the repo's shared UI and theme tokens. Keep the loading layout aligned with the live page. Verify it in light and dark themes and at narrow and wide widths. Next.js supports a skeleton as a route-level loading fallback. [Next.js loading UI](https://nextjs.org/docs/app/api-reference/file-conventions/loading)

## Has UI (tentative)

Yes.

## Shared understanding

- [ ] User confirmed (brainstorm hard-gate)

Does this match your intent: reuse the Loans home pattern to put the balance and next payment first, then show the installment schedule and payoff progress?

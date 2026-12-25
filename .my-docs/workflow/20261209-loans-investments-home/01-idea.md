# Idea / framing

## Intent

Make the Loans and Investments home pages feel like Money home. A person opening either page should be able to glance at the key amount, scan the supporting figures, and find the records or action they came for.

## Goals

- Carry over Money’s centered reading width, continuous page surface, prominent summary amount, and hairline row dividers.
- Keep the information specific to each page. Loans shows its summary, due status, and loan list. Investments shows its portfolio summary, activity, and portfolio snapshot.
- Rebuild both home-page layouts and controls from scratch using the Money statement pattern. Choose useful actions and records for each home page using existing data. Match the loading layouts to the finished views.

## Non-goals

- Changes to Money home, other Loans or Investments routes, or the calculation and fetching of existing figures.

## Anti-goals

- A card grid or extra charts that compete with the main amount.
- Losing access to existing controls or hiding useful records for visual consistency.

## Constraints

- Use the repo’s statement components and semantic theme tokens where they fit. Keep the same reading order on narrow and wide screens and verify light and dark themes. [Design guide](../../../docs/DESIGN_GUIDE.md)
- Money home sets the reference for summary and activity spacing. Loans and Investments already have route-level fallbacks and use local loading states. Update the affected skeletons alongside the live views. [Money home](../../../components/money-command-center.tsx) · [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)

## Has UI (tentative)

Yes. Existing API, database, authentication, and schema contracts are outside the proposed changes.

## Shared understanding

- [x] User confirmed

The user confirmed a fresh UI rebuild with Money home as the reference. Legacy home layouts and controls do not need to be preserved.

## Row layout

The user named **Your loans** and Investments **Activity** as direct matches for Money home’s **Activity** list. Use its flat three-column rows, with the date on the left, the record name or description in the middle, and the amount aligned on the right. For a loan, use the next due date or its status and the remaining balance. For investment activity, use the activity date and signed amount. The loading rows should use the same column layout.

# Idea and scope

## Intent

Bring the quiet Money statement style to Investments and Loans. Make the main amount and the Add action easy to find on a phone or desktop.

## Goals

- Use flat surfaces, hairline rows, teal heading actions with visible text, and one amount with clear emphasis where the page has a main total.
- Keep each loading skeleton aligned with its live page.
- Check light and dark themes at phone and desktop widths.

## Non-goals

- Keep existing calculation, data, navigation, and save behavior.
- Treat Quick Add, description hints, transfer fields, and inline transaction editing as context for the Money reference.

## Constraints

Follow the Money statement and entry section of the design guide. Use the installed Next.js guide for matching route loading states and the existing Playwright setup for viewport and theme checks. [Next.js loading UI](https://nextjs.org/docs/app/api-reference/file-conventions/loading) · [Playwright emulation](https://playwright.dev/docs/emulation)

## Has UI (tentative)

Yes. The proposed work changes existing pages and loading states.

## Shared understanding

- [ ] User confirmed scope.

The overview and Insights pages are the proposed scope. Include the loan detail where its ledger or heading needs the shared style. The user can say “just start” to skip this check.

Where should the Money style carry through after someone leaves the overview, especially on the detail, entry, and import screens?

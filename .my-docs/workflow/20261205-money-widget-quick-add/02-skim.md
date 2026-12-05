# Money implementation skim

**Result:** done

- **Create and edit.** The standalone edit page already mounts `TransactionEditFormLazy` with a transaction ID. Its form reads the transaction in the current workspace, uses the existing write operation, and refreshes Money queries. Mount that edit flow inside the existing expanded transaction item. The create form already handles ordinary entries, loan installments, and investments. Reuse those client paths. The work requires no API contract, database, or access changes.
- **Quick add.** The command input handles Escape. The Confirm & Route submit button has no owning form. A second text box appears inside the widget. The parser already reads `100k lunch cash` as 100,000 VND and resolves Cash. The existing 36 focused tests pass, so add regression tests at the form and browser boundaries before fixing the defect. Browser behavior remains unverified.
- **Layout.** The command center and Reports already use `gap-6`. Apply that section spacing to the widget sections and mirror it in their loading states. Respect reduced motion in the shared CSS transitions.
- **Old links.** Inspect callers for `returnTo`, investment, loan, and other supported search parameters. Forward each retired screen to its corresponding widget while retaining the applicable context. The former edit URL opens the editor inside the matching Transactions item.

[React form submission](https://react.dev/reference/react-dom/components/form) · [Next.js redirects](https://nextjs.org/docs/app/api-reference/functions/redirect) · [Reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion)

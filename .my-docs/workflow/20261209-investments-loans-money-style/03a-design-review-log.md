Result: clean

## Design review

- Scope matches the existing overview and Insights routes and the loan payment schedule. The route headers already own the two creation links. Reuse that path so each heading has one primary action and entry, settings, and Instruments keep their current behavior.
- Investment Results and loan Remaining are existing summary fields. The design preserves their query filters, currencies, and empty-state rules. Keep the loan urgency cues and installment controls in their current reading order.
- The plan covers route, query, and pagination loading states, including the responsive desktop table and phone rows. Use the same layout classes for each changed live section and its corresponding fallback. Data-dependent sections such as loan urgency may remain conditional.
- Investments and Loans overviews prefetch queries on the server. Playwright can delay browser requests, so verify a client-owned loading state with an intercepted request and check the route fallback separately. Confirm the intended app theme token is present in each browser run, since a saved theme can override system color-scheme emulation. [Next.js loading UI](https://nextjs.org/docs/app/api-reference/file-conventions/loading) · [Playwright network mocking](https://playwright.dev/docs/mock) · [Playwright emulation](https://playwright.dev/docs/emulation)
- No critical or major findings. The changes stay within UI and tests. API, database, and auth reviews are outside the change because the existing contracts stay in use.

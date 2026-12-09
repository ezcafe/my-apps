Result: clean

## Planned tests

- **Heading actions.** Update the existing route heading coverage for “Add activity” and “Add loan”. Assert visible labels and existing link destinations. Keep the checks for headings on Insights, settings, entry, and Instruments.
- **Statement views.** Use populated fixtures for both overviews, both Insights pages, and a loan detail. Check that Results and Remaining lead their summaries without losing secondary metrics, amounts, or currencies. Verify no page overflow at 320 and 1280 CSS pixels with each actual app theme active. Include long names and amounts on phone rows.
- **Existing controls.** Exercise a loan filter and opening the matching loan. Browse the payment schedule, including paging where the fixture returns more rows. Keep investment ledger navigation and chart disclosures working.
- **Loading.** Hold client-owned summary and ledger requests until the browser has asserted visible placeholders. Release the requests and compare the main section and row positions at the same viewport. Check server route fallbacks separately because a browser API mock does not intercept server prefetch. [Playwright network mocking](https://playwright.dev/docs/mock) · [Next.js loading UI](https://nextjs.org/docs/app/api-reference/file-conventions/loading)
- **Red and green evidence.** Run the focused tests before editing app code and capture the assertions that fail against the old UI. A missing login, a skipped test, or a bad fixture does not count. Run the focused tests again with TypeScript and the full unit suite after the change.

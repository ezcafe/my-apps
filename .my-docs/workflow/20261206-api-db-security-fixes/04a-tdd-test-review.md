Result: clean

# TDD test plan review

All nine findings have a focused regression case. The build should establish the expected failure for each case before changing the matching production code, then keep the case and verify it passes.

- **Cache and bootstrap.** Use seeded test identities or mocked access checks. Assert an authorized browser can load its workspace and a browser whose grant was removed receives the normal access-denied state on reload. Use focused request tests for token scope and denial before setup writes.
- **Push destinations and database roles.** Stub outbound delivery and assert only approved stored subscriptions reach the transport. When testing the browser settings flow, inject a synthetic subscription and assert the user-visible setup outcome. Verify connection roles using disposable PostgreSQL. Database credentials and privileges have no browser entry point.
- **Recurrence and quotes.** Use real PostgreSQL for concurrency and use a browser test for manual generation and stale template refresh. Check the portfolio chart with a stubbed provider and focused assertions that its read path makes no vendor requests or writes.
- **Reminders.** Cover concurrent workers, lease and retry transitions, same-day delivery state, and backlog draining through the cron entry point with a fake clock and push transport. Scheduling and claim state have no browser entry point. The browser subscription flow covers push setup.
- **Uploads and reports.** Test valid and oversized browser uploads and add focused byte-stream coverage. Exercise one combined report operation, stale request cancellation, and the UI state for successful sibling sections after a partial failure. Check light and dark loading states if the change affects their structure.

Deployment checks for production roles, network policy, scheduler, and report performance remain separate from the test suite.

[Playwright best practices](https://playwright.dev/docs/best-practices)

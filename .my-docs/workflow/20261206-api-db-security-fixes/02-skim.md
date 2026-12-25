# Skim

**Result:** done

- GraphQL request authentication runs in `lib/graphql/http-handler.ts`. The response cache and resolver context are configured in `lib/graphql/money-yoga.ts`. The browser Money, Loans, and Investment query options call separate bootstrap fields.
- Privileged database access uses `withBypassRls` in `db/index.ts`. Audit its cron, housekeeping, and import-preview callers before changing credentials. Role setup spans migrations 0034 and 0052, Docker initialization, and Compose.
- Recurring generation and catch-up both use `lib/money-services/recurrence.ts`. The existing workspace/recurrence/time index is non-unique. The user-facing mutation is separate from cron.
- Loan reminder delivery reads subscriptions in `lib/loans-push-server.ts` and records notification state in `lib/loans-services/reminders.ts`. The current daily eligibility belongs to the installment.
- Investment GraphQL reads can call quote history inside workspace transactions. The vendor refresh also runs inside an elevated cron transaction. Review other callers of the portfolio service for the same range rules.
- Four multipart imports use `Request.formData()`. Existing JSON routes use a bounded stream reader in `lib/request-guards.ts`.
- Reports launch five separately cached operations. The shared GraphQL client lacks a cancellation signal. Money transaction writes currently invalidate active Money and Investment queries through a broad helper.

# Test log

**Result:** success
**Test path last run:** full
**Smoke source:** Smoke-Task
**Updated:** 2026-12-06T19:44:19+07:00

## Smoke

- **Independent smoke passed.** The isolated bench returned 200 from health, rejected anonymous GraphQL workspace bootstrap, and rejected unauthenticated quote and loan cron POSTs.
- Thirteen focused checks passed with no skips. Ran `node --import tsx --import ./scripts/test-env.mjs --test lib/graphql/money-security-regression.test.ts lib/request-guards.multipart.test.ts lib/loans-push-server.test.ts lib/investment-services/quote-refresh.test.ts`.

### Build verification

- Full unit suite passed. Main group 1,767 passed and 32 skipped. Module-mock group 25 passed.
- TypeScript, changed-file lint with zero errors, and diff whitespace checks passed.
- Fresh PostgreSQL 18 migration and seven opt-in checks passed using separate web and maintenance logins.
- Six authenticated Chromium checks passed against the disposable app. Reports passed in light and dark. Other checks covered uploads, portfolio dates, recurrence replay, and push enrollment.

## Suite / e2e

- Final `pnpm test` passed after both review fixes. Main group had 1,767 passed and 32 skipped. The module-mock group had 25 passed. Both groups had zero failures.
- PostgreSQL 18 applied all migrations to a fresh disposable database. Seven checks passed, including role separation, bootstrap, recurrence, loan delivery, and quote scheduling for active instruments without a Yahoo symbol.
- Six authenticated Chromium checks passed during build verification. They covered reports in both themes, multipart limits, portfolio dates, recurring transaction replay, and push enrollment against the isolated app.
- The final production build compiled, passed its TypeScript check, and generated 78 pages. Type checking, targeted lint, and `git diff --check` also passed after the final fixes.

The browser and PostgreSQL fixtures are local. Production ingress, outbound network controls, worker schedules, credential rotation, and historical financial data remain deployment checks.

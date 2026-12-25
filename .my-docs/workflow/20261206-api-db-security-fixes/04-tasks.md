# Tasks (TDD-ready)

For each bug, reproduce using a controlled test, record the expected red signal, make the smallest complete change, and run the same case green. Add user-flow E2E where reachable. Use local test databases, seeded users, mocked delivery providers, and fixtures. Keep all regression tests.

## Planned tests

| Case | Failing test name | Files and done evidence |
|---|---|---|
| Cache | Private analytics denies access after token revocation or workspace grant removal | `lib/graphql/{http-handler,money-yoga}*` and auth fixture tests. Assert fresh checks on repeat requests. |
| Bootstrap | A bearer credential cannot bootstrap a workspace outside its grant or trigger session seeding | `lib/graphql/{money,loans,investment}-resolvers*` and bootstrap callers. Exercise browser startup and token denial. |
| Push egress | An unapproved stored endpoint never reaches the push transport and registration rejects it | `lib/validators/loans.ts`, `lib/loans-push-server*`, subscription service. Stub transport. E2E approved subscription setup if supported by browser fixtures. |
| Roles | Web runtime cannot assume maintenance and missing maintenance configuration yields a clear error | `db/index.ts`, migration, Compose/bootstrap, role docs. Verify both web and maintenance logins against a disposable local PostgreSQL instance. |
| Recurrence | Concurrent generation of the same slot creates one posting and one balance adjustment | `lib/money-services/recurrence*`, Money resolvers, schema, migration. Add PostgreSQL concurrent-worker test and user-triggered generation E2E. Verify schedule and editing separately. Retry the exact expected slot after commit and assert conflict without generating the next slot. Verify missing or malformed input fails without writes, and a stale browser refreshes the template list. |
| Quotes | Portfolio rejects invalid and oversized ranges and reads without calling Yahoo or changing rows | Investment resolver/services and quote cron. Stub vendor, assert no active transaction on fetch, bounded concurrency, saved results, and chart E2E. |
| Loan reminders | Overlapping claims send once per active lease and a transient endpoint failure retries without repeating a successful endpoint | Reminder cron, push service, schema, migration. Verify lease expiry, stale acknowledgement, day rollover, and terminal outcomes using a local DB and mocked transport. A legacy same-day marker must suppress materialization without suppressing retry of an existing row. Use a fake clock and more than 50 due deliveries to test 08:00 and later five-minute invocations. Assert all eligible deliveries drain across ticks, a transient failure retries at or after its next-attempt time, and successful endpoints do not repeat that day. Check no sends before the configured 08:00 window or after its UTC day rolls over, including a non-UTC scheduler case. Verify the documented scheduler cadence and test the old-worker drain and new-worker activation sequence against the cutover checklist. |
| Uploads | Oversized streamed multipart requests are rejected before complete buffering with no length header | `lib/request-guards*` and four multipart handlers. Test normal form, per-file limit, total-body cap, and malformed streams. Exercise browser oversized and valid imports. |
| Reports | One request loads command reports and a filter change cancels stale work | GraphQL request wrapper, query options, reports widget, and affected invalidation callers. Assert matching invalidation for linked writes and no unrelated refetch. Add a contract test in which one nullable child fails and its siblings remain available. Assert standalone root contracts still work and cancellation does not trip the circuit. Browser test for request count and visible success/error behavior. |

## Verification

Run targeted tests first, then repository type checks and the relevant integration and Playwright subsets. Verify layout and loading parity for reports in both themes. Capture request counts and local timing with test data. Production p95, deployed database roles, and network controls remain deployment checks.

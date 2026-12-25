# Code review log

**Overall Result:** clean

## Adversarial

**Result:** clean

- The Money GraphQL endpoint now reaches live authorization for every request. The four browser-only bootstrap entry points reject API tokens before workspace selection or setup writes.
- Recurrence locks the template and checks the original slot before inserting. The transaction, balance change, and schedule advance share the same commit, and the new unique index backs the write path.
- Loan delivery rechecks the current lease, subscription, and workspace access before sending. Provider requests run outside the transaction. The hostname policy and manual redirect handling apply to stored subscriptions.
- Both declared and streamed upload sizes are bounded. File size and archive expansion retain their own limits.

## Quality

**Result:** clean

- **Correctness.** Combined reports keep usable sibling sections when another field fails. Linked-ledger writes invalidate affected journals, while ordinary Money writes invalidate Investment cash totals without refreshing unrelated Investment data.
- **Readability.** The shared form reader, bootstrap guard, and report query reuse existing boundaries. Job state lives in named fields.
- **Architecture.** Web and maintenance connections are separate. Vendor calls, claims, and writes have distinct transaction scopes.
- **Security.** Authorization checks stay close to the protected data. The maintenance migration replaces broad table grants with grants for the audited jobs.
- **Performance.** Upload work is bounded, report requests are cancellable, and scheduled vendor processing has batch and concurrency limits. The browser still waits for the combined response, so production latency should be measured during rollout.

## Merged

**Result:** clean

- The API lens found no open major issues. Existing reports keep their contracts, and the combined report keeps successful sections when one fails.
- The database lens confirmed the FX-only quote scheduler correction and its PostgreSQL regression. It found no open major issues in database roles, recurrence posting, reminder claims, or bounded quote work.
- Production checks remain for credential rotation, worker schedules, ingress limits, egress rules, and performance.

References: [GraphQL error handling](https://www.graphql.org/learn/debug-errors/) · [PostgreSQL locking](https://www.postgresql.org/docs/current/explicit-locking.html)

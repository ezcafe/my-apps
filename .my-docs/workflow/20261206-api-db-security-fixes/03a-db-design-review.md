Result: clean

# Database design review

The revised design closes both prior major findings.

- **Recurrence slot.** Manual callers send the observed UTC slot and retain it for retries. The worker compares it under the row lock before posting. Missing input fails before database work and a stale slot returns a conflict without creating the next occurrence. Posting, balance updates, tags, and schedule advancement stay atomic. The immutable slot supports a partial unique index while retaining historical balances. The writer drain also covers mixed deployments and rollback. [PostgreSQL row locking](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS)
- **Reminder cutover.** The old UTC marker suppresses materialization for prior same-day sends. Existing rows retry independently, with no new writes to the legacy marker. SQL bounds materialization to 200 and claims to 50 per invocation, and lease-token checks protect acknowledgements. Draining old workers before enabling the new scheduler and holding rollback until the next UTC day or reconciliation avoids duplicate sends at the cutover. [PostgreSQL SELECT locking](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)
- **Other database work.** Retain staging checks for separate role credentials and non-owner web access. Release database transactions before outbound quote calls. The planned tests cover overlapping workers, recurrence retries after commit, and the reminder batch and rollout boundaries.

- **Reminder cadence.** Five-minute ticks permit batches and eligible retries to drain during the existing delivery window. Same-day keys and lease checks preserve delivery state across ticks. The plan covers more than 50 due deliveries, a later retry, successful endpoint suppression, and UTC rollover with a non-UTC scheduler.

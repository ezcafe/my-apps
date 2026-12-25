# Database lens

**Lens:** db  
**Result:** clean

## Findings

**Resolved. FX-only instruments now receive currency rates.** The bounded claim includes active cross-currency instruments with no Yahoo symbol. The worker stores their rates and advances their lease without requesting price history. The PostgreSQL regression first failed on the missing GBP rate, then passed and verified that the instrument received its next refresh time.

| Check | Finding |
|---|---|
| Types, nulls, and indexes | Recurrence partial uniqueness and reminder claim indexes match their write and claim queries. The quote refresh index now covers all active rows, including the FX-only candidates. |
| Role scope and tenant ownership | Web transactions take scoped workspace context. Separate maintenance credentials are used for audited connector, cleanup, and cross-workspace job calls. |
| Migrations and rollback | Journal ordering is consistent. The recurrence migration leaves historical slots unset and avoids reconstructing them from editable transaction dates. Worker cutover and rollback are covered in the design and runbook. |
| SQL bindings and numeric precision | Reviewed modified queries for array-bind and integer-sum patterns. No new instances found. |
| Bounded queries and transactions | Claim queries have explicit batch limits. Recurrence posting and balance movement are atomic. External sends and quote fetches run after their claim transactions close. |
| Verification | Fresh migration and real database regressions cover role separation, recurrence, reminder leases, and quote claims. The quote claim test covers a distinct currency pair needed only by a symbol-less instrument. |

[PostgreSQL locking documentation](https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE)

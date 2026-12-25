# Idea and scope

## Intent

Fix every item in the API, database, and security audit. Preserve normal application behavior while tightening access checks, improving background job reliability, and reducing unnecessary API and database work.

## Goals

1. Make private GraphQL cache hits honor current credentials, workspace membership, and app grants.
2. Bind bootstrap queries to their authorized audience and workspace. Keep read-only token operations free of writes.
3. Restrict outbound loan push delivery to approved HTTPS providers, including for stored subscriptions.
4. Separate the web database login from maintenance privileges. Replace the broken transaction fallback and document the production credential and grant changes.
5. Prevent parallel recurring Money runs from posting or changing balances twice. Check existing data before adding a uniqueness rule.
6. Keep investment vendor calls outside database transactions. Bound report date ranges and move quote backfill out of the portfolio query.
7. Claim loan reminders safely across overlapping workers and track delivery outcomes and retries.
8. Reject oversized imports before buffering.
9. Reduce report request fan-out and stale work with cancellation and scoped invalidation.

## Non-goals

A new product feature, a visual redesign, production data changes, and live production network testing.

## Anti-goals

Cross-workspace access through caching, silently deleting existing financial rows, losing notification delivery state, or breaking supported import or push flows.

## Constraints

Keep relevant unit and user-flow regression tests. Reproduce failures before editing production code. Use the repository's documented database and Next.js conventions. Production ingress, database role provisioning, and outbound network policy need deployment checks.

## Has UI (tentative)

Yes. Report request changes affect a browser flow. Decide in design whether to defer visible sections and update skeletons if their layout or loading behavior changes.

## Shared understanding

The user replied “Implement the fix for all items” immediately after the written audit listed the findings and proposed direction. This confirms scope for ideation. Implementation design approval is still pending.

## References

- [Next.js data security guide](https://nextjs.org/docs/app/guides/data-security)
- [OWASP SSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html)
- [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)

# Money dashboard fixes and 2036 pages

**Result:** done

## Option A — Refresh the summary on demand and reuse the dashboard style

Set `"Query.moneyAnalyticsSummary": 0` in the Yoga response cache configuration. The existing client query invalidation can refetch the summary after successful saves. Keep the client stale time and the other server cache entries.

Use the URL to select named widgets. Add Accounts and Categories to the existing view parser and use the dashboard’s route navigation for all named widgets. For example, clicking Accounts goes to `/money?view=accounts` and clicking Transactions then goes to `/money?view=transactions`. Derive the rendered widget from the current URL so a mounted component follows navigation. Preserve command entry and the existing quick-add and edit links. Clear transient command text when selecting a named widget, and scope edit-specific query parameters to Transactions.

In each category type section, form stable groups by parent ID, with roots and orphaned search results still visible. Use the full category lookup for parent names. Order groups by parent name with an ID tie-breaker and rows by name with an ID tie-breaker. For example, Expense can show Dining and Groceries together under Food, followed by Fuel and Parking under Transport.

Render a decorative chevron on the shared Filters & actions button that follows `aria-expanded`. Keep the count and reserve space for the arrow in both states.

Apply the dashboard’s 2036 tokens, spacing, hierarchy, and control treatments to Accounts, Categories, Merchants, Tags, Budgets, Rules, Recurrence, Import data, and Import all. Reuse shared headers and surfaces where the layouts match. Keep existing data hooks, validation, navigation, and import steps. Match loading placeholders to the updated layouts and check both themes.

- **Pros** — The cache change is limited to the summary operation. Named widgets support direct links and history with the existing route structure. Shared settings and import pieces keep the visual treatment consistent.
- **Cons** — Each summary refetch reaches the summary resolver and spends time computing the totals.

Yoga supports field-level cache TTL settings. [GraphQL Yoga response caching](https://the-guild.dev/graphql/yoga-server/docs/features/response-caching)

App Router supplies the current query parameters through its page prop or client hook. [Next.js useSearchParams](https://nextjs.org/docs/app/api-reference/functions/use-search-params)

## Option B — Keep the server cache and explicitly invalidate summaries on writes

Keep the 45-second TTL. Add an explicit, workspace-scoped cache invalidation on every write that can affect summary totals. For example, after saving a transaction, invalidate cached summary responses for that workspace across all stored filter variants. Use the same widget and style changes as Option A.

- **Pros** — Repeated summary requests can hit the server response cache between writes.
- **Cons** — The invalidation has to cover every write path, filter variant, and relevant cache instance. An omitted path can serve old totals, and cache plumbing adds code to mutation handling.

## Recommendation

Choose Option A. The installed Yoga probe reproduced the stale response with the existing cache policy and scalar response types. Removing the summary’s server cache closes that path while preserving the current query and mutation shapes. Reuse the existing Money dashboard primitives and route helpers to keep the change focused.

## Proposed scope

UI yes. API yes, due to the summary response cache policy. Database no. Auth, PII, and schema no.

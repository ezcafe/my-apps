# Money dashboard and page analysis

**Result:** done

## Transaction summary

Both quick add and the full transaction form invalidate the Money query root after a successful write. The three tiles subscribe to a summary query under that root. Yoga also caches the server response for 45 seconds. Its automatic mutation invalidation matches GraphQL entities in the response, while the summary and transaction mutations return JSON scalars. [GraphQL Yoga response caching](https://the-guild.dev/graphql/yoga-server/docs/features/response-caching#invalidations-via-mutation)

A standalone run with the installed Yoga plugin and the same JSON scalar, session cache, 45-second summary TTL, and mutation invalidation reproduced the issue. The first query returned a total of 0, the mutation incremented the total, and the second query returned the same cached total without reading again. No database or running app was needed for that probe.

The fix needs a fresh server result after the existing client refetch. Cover both creates and edits, and check the workspace and date filters stay in effect. The summary cache behavior is in API scope. No public GraphQL field or input change is required by the identified bug.

## Widget state

Accounts and Categories currently update local command text, while Transactions, Reports, and Settings use route navigation. The query parser does not accept Accounts or Categories, and the command center initializes its URL-view flag only at mount. Check transitions in both directions, direct links, reloads, and Back and Forward. Check command search, quick add, and transaction edit URLs for regressions. The installed Next.js navigation guide covers updating route query parameters through the router or History API. [Next.js linking and navigating](https://nextjs.org/docs/app/getting-started/linking-and-navigating#native-history-api)

Categories already have separate Income and Expense sections. The lookup data includes parent IDs used by the settings editor. Keep rows sharing a parent together after applying the current filters. Include roots and a search result whose parent is outside the filtered list.

The shared Filters & actions control already exposes its expanded state and optional count. It lacks an arrow element. Check the closed and open states and the count in each widget that uses it.

## Settings and import

The nine pages use several shared settings sections, headers and loading fallbacks. Import data and Import all use separate wizards. The confirmed visual reference is the current Money dashboard under the existing 2036 preset. Compare the pages in light and dark modes, including their loading, empty, error, and form states. Exercise existing settings actions and the import workflows with test data.

## Open checks

- A browser regression still needs to reproduce the widget switch and demonstrate the stale tiles through the user flow.
- Review how related analytics cache entries behave after a write before deciding the size of the cache change.
- Check the existing browser test session and seed data before the functional and theme checks.

**Proposed scope** UI yes, API yes, database no, auth/PII/schema no.

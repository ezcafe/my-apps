clean

## Review

- The cache change is limited to the summary field. The API review reproduced stale responses after both writes and confirmed that the proposed setting refreshes the summary while preserving caching for other fields.
- The existing Money page already parses query parameters and keys the command center by location. Use that route contract for the named chips and keep the current quick-add and edit links. The browser regressions cover direct links, reload and history. [Next.js useSearchParams](https://nextjs.org/docs/app/api-reference/functions/use-search-params)
- Category grouping uses existing parent IDs within the existing type sections. The design handles missing parents in search results and defines a stable sort. The shared chevron follows the existing accessible disclosure state.
- The nine routes use the existing 2036 tokens and shared controls. Keep their workspace and data paths, match use of loading placeholders, and exercise existing settings actions and both import wizards in light and dark modes.

## Build checks

- Test named widget keyboard shortcuts alongside chip clicks where the keyboard already invokes the same action. Preserve the command bar's free-text and entity-search behavior.
- Keep server assertions on the same summary request before and after writes and browser assertions on the tiles after returning from the save flow. Test a transaction inside the active period and workspace.

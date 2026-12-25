# Design

**Result:** done

## Option A — Shared inline chips with search

Example: show `Checking  ·  Cash  ·  Credit card`, followed by a labeled `Search accounts` field. Typing “sav” shows a `Savings` chip beneath the field. A check and 2036 selected color identify the selected value.

- **Pros:** Keeps frequent options close, works consistently across Money, and keeps long lists compact on initial render.
- **Cons:** Search results need room to wrap, especially on phones. Requires preserving existing field labels, roles, and required and disabled behavior in the shared component.

## Option B — Always show every inline chip

Example: render all 12 account chips in a wrapping group sorted by usage.

- **Pros:** Every choice is visible immediately, with no disclosure control.
- **Cons:** Large workspaces push the form down, especially on phones. Multiple long lists make scanning harder.

## Recommendation

Use Option A. Reuse the existing Money chip styles and ranking logic. Rank dynamic choices by workspace usage count with a stable tie order, and leave static enums in their defined order. Keep selected values visible alongside the frequent choices. Place a labeled search input directly below those chips on long lists and render matching choices as selectable chips beneath it. Keep the results inside the same field. When the empty search field is focused, reveal the remaining choices so users can browse. Show an empty state when nothing matches and restore the browse results when the query is cleared. Short fixed lists show all chips inline. Preserve original field values and form semantics, including an explicit clear choice for optional fields. Use the existing 2036 tokens and verify light and dark. [Material 3 chip interactions](https://developer.android.com/develop/ui/compose/components/chip), [W3C search input semantics](https://www.w3.org/TR/2026/REC-html-aria-20260811/).

Keep the widget’s Income then Expense split and correct any parent grouping that fails a regression.

## Analytics timezone

The original distribution query failed in PostgreSQL with `22023` for the stored zone `Asia/Saigon`. A read-only check verified that PostgreSQL accepts `Asia/Ho_Chi_Minh` and buckets `2026-11-30T17:00:00Z` in December. IANA defines `Asia/Saigon` as a backward-compatible link to `Asia/Ho_Chi_Minh`. [IANA backward links](https://github.com/eggert/tz/blob/main/backward#L298), [PostgreSQL timezone names](https://www.postgresql.org/docs/18/view-pg-timezone-names.html).

Map the legacy alias to its canonical name at the shared `loadWorkspaceTimezone` boundary in `lib/money-services/analytics.ts`, where the chosen zone is loaded and cached for Money’s day and month queries. Retain the stored value, timezone sync contract, existing UTC default, and passthrough for other names. A wider alias map would require verifying each mapping against PostgreSQL and identifying other failing workspaces. The single verified mapping fixes existing and future uses of the reported browser alias without a migration or new dependency.

Keep the query shape, date bounds, exclusion and workspace filters, and GraphQL payload. Verify both Distribution and Insights, along with the other report queries that share the timezone loader.

## Proposed Has

UI=yes, API=yes, DB=yes, auth/PII/schema=no. The distribution fix touches a database-backed aggregate. No schema change is planned.

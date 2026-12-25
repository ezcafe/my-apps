# Money design questions

**Result:** frontier-empty

| Decision | Expected behavior |
| --- | --- |
| Summary freshness | After each successful add or edit, the current workspace and period show fresh Expenses, Net, and Income totals. Existing filter and exclusion rules still apply. |
| Widget links | Accounts and Categories open at their requested URLs. Transactions uses its existing workspace view. Direct links, reloads, and browser history restore the corresponding widget. |
| Category order | Keep the type sections and place categories with the same parent together within each section. Keep search results whose parents are outside the filtered list. |
| Filters and actions | Show a chevron that reflects the existing expanded state. Keep the active filter count and disclosure behavior. |
| Visual direction | Apply the existing Money dashboard’s 2036 style to the nine named routes. Keep their workflows and verify live and loading views in light and dark modes. |

The request and the confirmed visual reference settle the product choices. The server cache policy, URL update method, and shared style code are implementation choices for design and review. Yoga supports cache settings per GraphQL field. [GraphQL Yoga response caching](https://the-guild.dev/graphql/yoga-server/docs/features/response-caching)

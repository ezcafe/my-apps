Result: clean

# Money UI design review

The design covers all six approved recommendations and preserves existing routes, data contracts, and permissions. API and database reviews are skipped for this UI-only scope.

| Check | Review |
| --- | --- |
| Reports | Actuals can load independently. Show an estimate only with usable history and make both endpoints available as text. Label line styles, pending states, and failures explicitly. |
| Quick Add | Keep the existing draft and validation as the source of truth. Use a currency-aware example and preserve specialized transaction flows. |
| Filters | Derive the visible scope from the effective query. Preserve structural account and category scopes when clearing user filters. For a page with local search and older rows, avoid suggesting that the full ledger was searched. |
| Settings | Reuse the existing list, edit forms, and mutation feedback. Preserve both rule types and move creation behind a clear action. |
| Imports | Keep terminal results visible. A partial ZIP commit consumes its preview. Another submission needs a new preview and should distinguish imported, failed, and pending groups. Use returned counts when supplied. |
| Bills and Savings | Align the summary and trend footprints in route and in-page loading. Use an explicit full-workspace export label. |

The build plan requests focused failing tests and browser coverage. Provide accessible announcement of pending, success, and error feedback. [W3C status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages)

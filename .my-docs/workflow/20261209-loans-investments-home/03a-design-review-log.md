Result: clean

The design follows the existing Money statement pattern and keeps both homes within their current workspace providers. It covers populated, loading, empty, and retry states. The reuse targets exist in the repo. No API or database review is required.

## Build notes

- Keep the investment-only account-type lock on the Activity preview regardless of how many accounts have loaded. Its full ledger link must carry the dates and eligible account IDs. If presented as a permanently scoped ledger, reuse the investment preset as a scope lock through Apply, Reset, pagination, and detail return. The existing Money transaction route currently treats only `scope=spending` as a locked scope.
- Write the return URL test against `moneyDetailReturn` in the existing statement test file. Use the destination pathname allowlist after same-origin parsing.
- Keep payment actions reachable when changing the Loans due display. The current banner has inline payment actions and the detail route already serves as the secondary entry point.
- Use the existing first-load filter builders so that live statement queries and server seed keys agree. Keep route fallbacks and local pending states aligned to their live sections. [Next.js loading behavior](https://nextjs.org/docs/app/api-reference/file-conventions/loading)

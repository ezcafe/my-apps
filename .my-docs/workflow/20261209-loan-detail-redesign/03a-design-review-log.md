Result: clean

## Review

- **Scope** The flat detail stack follows the summary, status strip, and table hierarchy in `LoansDashboard`. The implementation stays within the detail surface and can preserve the current workspace, queries, mutations, calculations, and drilldown.
- **States** The design covers overdue, due soon, upcoming, and paid-off loans. Preserve the existing behavior when an active loan has no next installment. Keep the Pay control alongside the status copy so the live status region contains text.
- **Loading** `LoanDetailPageSkeleton` supplies the route, dynamic import, and workspace/query loading states. The schedule and chart have additional local fallbacks. Match those to the shared page order and responsive layout. [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)
- **Verification** The focused layout and loading tests cover the new visual order. The existing payment and schedule paging tests cover key interactions. The planned narrow and wide checks exercise both themes.

API and database reviews skipped. The design changes presentation only.

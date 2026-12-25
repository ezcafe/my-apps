# Skim

**Result:** done

- Money's home branch in `components/money-command-center.tsx` uses a centered `max-w-4xl` container, a 48px gap between statement sections, one large light-weight amount, and flat date, description, and amount rows. `components/money-statement.tsx` supplies statement loading pieces.
- Loans home renders `MoneyLoansHome` and `LoansDashboard`. The dashboard owns list, summary, due status, filters, and two responsive loan layouts. Loan detail already has payment actions.
- Investments home uses `InvestmentOverviewPage`, investment ATF/holdings/open-position queries, and a scoped `MoneyTransactionsPage`. It currently presents the activity as a separate ledger section and uses tables for the snapshot.
- Both routes hydrate existing workspace-scoped queries. Their `loading.tsx` files call feature skeletons. [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)
- Existing tests cover themes and 320/1280px widths in `e2e/investments-loans-statement.spec.ts`.

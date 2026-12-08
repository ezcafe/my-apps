# Current screens and boundaries

Result: done

- The Money landing page prefetches the spending ledger for the signed-in user and hydrates MoneyCommandCenter. It switches accounts, categories, all transactions, reports, settings, entry and editing inside one component. Bills and Savings use separate MoneyTransactionsPage presets.
- MoneyWorkspaceSettings links to accounts, categories, merchants, tags, budgets, rules, recurring transactions and CSV import. Import has individual and combined modes. Transaction detail, bulk edit and record editors have existing service-backed components.
- MoneyWorkspaceProvider belongs to the Money route layout. Investments and Loans each have a shell entry even though they share the Money workspace key. Shared components need a Money-specific caller or variant when their appearance changes.
- The design guide puts primary actions in PageHeading, destinations in the app menu and data in sharp tables. Existing route loading files and dynamic component fallbacks both need the new geometry. [Next.js loading convention](https://nextjs.org/docs/app/api-reference/file-conventions/loading)

Clarity check completed against the route tree, workspace registry and current command centre.

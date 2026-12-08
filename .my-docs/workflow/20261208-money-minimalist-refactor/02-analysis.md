# Scope and risks

Result: done

The monthly ledger is the frequent reading task. Entry is the frequent write task. Reports and management need their own address so loading the home page can avoid their controls and lookups. Expenses, income, transfers and recurring records already have form and mutation logic. Keep their validation, scoped reads and invalidation when rebuilding the presentation.

Trace links into Money from shell navigation, sign-in landing, report drilldowns, imports and editors. Preserve the context of the new screen when returning from a record. Check values under workspace switches and filtered or empty periods. Treat amounts as currency-specific wherever the existing data supports multiple currencies. Never create a mixed-currency total in the browser.

Clarity check found two questions for the grill. Who chooses the default composition? Which products share the scope when they share a workspace key?

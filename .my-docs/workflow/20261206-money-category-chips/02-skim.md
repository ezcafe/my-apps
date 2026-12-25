# Skim

**Result:** done

- The home Categories widget already splits Income and Expense and calls `sortMoneyCategoriesByParent` for each split. The helper groups direct siblings and uses the full lookup map for group names after filtering.
- The Money quick picker has reusable usage ranking, overflow, and option styling. Accounts, categories, merchants, and tags can carry `usageCount`. Several settings screens currently replace counts with zero.
- The distribution resolver calls `computeMoneyAnalyticsDistribution`, which runs two category aggregates alongside a monthly expense rollup. The log maps the generic response to a failure in the monthly rollup query.

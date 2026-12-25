# Design questions

**Result:** frontier-empty

- **Does the forecast show a balance?** Use estimated cumulative net cash flow. Existing data gives recorded income and expenses for the selected period.
- **When is a zero valid?** After the relevant query succeeds. An empty or all-zero history has its own forecast state. A workspace or period change must not promote previous data into the new scope.
- **Does a partial ZIP result allow a blind retry?** Show what committed and where the import stopped. Ask for a fresh review before another submission. A full failure may retain its review where the existing preview is still usable.
- **Are optional ledgers or settings being restructured at the route level?** Keep their URLs and current contracts. Make changes inside the existing pages and skeletons.

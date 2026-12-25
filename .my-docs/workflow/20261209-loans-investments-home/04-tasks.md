# Tasks (TDD-ready)

## Planned tests

| Case | Failing test name | Covers |
| --- | --- | --- |
| Scoped investment detail return | Investments row details return to Investments home | Extend `lib/money-statement.test.ts` to accept the exact home route and reject sibling, lookalike, and foreign destinations. Run before editing the resolver. |
| Loans and Investments statement homes | Statement homes share the Money reading width and flat rows | Update and extend the home sections of `e2e/investments-loans-statement.spec.ts`, preserving existing assertions on other routes. Use mocked rows, 320px and 1280px, light and dark. Assert shared reading width, section order, loan detail destination, date/description/amount rows, investment-only activity and navigation targets, focus, no overflow, and matching pending/live geometry. Run the focused spec before production changes. |

## Build order

- [ ] Write failing checks and record their output before changing production UI. Where a service or auth dependency blocks the browser spec, attempt the supported setup and report any remaining gap. Use a deterministic focused component check of the layout before production changes so the UI red test is still observed.
- [ ] Build the common home layout and matching fallback pieces. Update only the affected home presentation and shared components needed by it. Leave route seeds and other routes alone unless a necessary presentation dependency calls for a minimal change.
- [ ] Wire Loans balance, rows, filtering, and due state. Check that the populated and empty flows keep add and detail links reachable.
- [ ] Wire Investments summary, scoped recent activity, and snapshot. Check exactly scoped full ledger, valid detail return, and absence of an unscoped view-all link.
- [ ] Run focused unit and browser checks, typecheck, and light/dark narrow/wide verification. Compare summary and section coordinates during loading and after data resolves.

**Result:** clean

# TDD test plan review

The planned tests cover the behavior added or changed by S1–S3 with usable public seams and explicit outcomes. No additional test-plan findings remain.

## Coverage

- **T1** exercises lazy shared client creation through `db` in an isolated child process and observes the cached client options and codecs. It names the expected red state (`infer === false`) and green state (`infer === true`, `prepare === false`, identity codecs). This covers the `db/index.ts` change while avoiding a production-only proxy seam.
- **T2** covers driver behavior with literal raw-query results, mapped timestamp/JSONB round trips, maintenance client options, and the required live DB suites on both ledger fixtures. The test URLs and skip reconciliation are concrete enough to distinguish fixture-only skips from missing coverage.
- **T2b** states the repro-first order, tied timestamp fixture, later row, wrapped error expectation, and exact ordered page-two IDs after a conditional fix. The plan correctly limits an E2E test to the case where the UI actually sends a cursor. `lib/money-services/transactions.ts:329–353` confirms the ascending keyset branch interpolates `occurredAt` into raw SQL at line 351 and applies the id tie-breaker. This is a concrete regression case, not a generic driver smoke test.
- **T3** gives literal HTTP status/data/error outcomes for the Yoga behavior matrix and names separate build, lint, typecheck, unit, Docker, and signing checks. It includes non-disclosure and production introspection limits.

The cases align with the current design and the clean API/DB reviews. External/live boundaries use disposable databases or standalone servers, with explicit env and fixture constraints. The lockfile cutoff checks remain verification evidence under S1, rather than behavior tests, and are specified with an exact UTC cutoff and rejection conditions.

## Evidence checked

- `.my-docs/workflow/20261215-dependency-uplift/03-design.md` — S1–S3, D1.1a, D6, and acceptance checks.
- `.my-docs/workflow/20261215-dependency-uplift/03a-api-contract-review.md` — clean review of API/Yoga contract coverage.
- `.my-docs/workflow/20261215-dependency-uplift/03a-db-design-review.md` — clean review of driver and live DB coverage.
- `.my-docs/workflow/20261215-dependency-uplift/04-tasks.md` — Planned tests T1, T2, T2b, and T3.
- `lib/money-services/transactions.ts:329–353` — cursor branch and raw `Date` interpolation.
- `db/index.ts` and existing `db/*.test.ts`, `lib/*-postgres.test.ts` — shared client and live DB test patterns.

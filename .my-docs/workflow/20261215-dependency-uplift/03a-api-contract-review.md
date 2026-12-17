**Result:** clean

# API contract review after the fixed cutoff revision

**The prior Major remains resolved.** No Critical or Major API findings remain. [Design lines 188–205](03-design.md#concrete-example) and [S3/T3](04-tasks.md#planned-tests) still require anonymous HTTP checks on both canonical endpoints in the production standalone build. The D6 changes affect dependency selection and verification in S1. They preserve the schema, handlers and T3 coverage.

## Lockfile and compatibility

- **D6.** S1 scopes [pnpm referenceTime](https://pnpm.io/settings/dependency-resolution#referencetime) to `2026-12-16T00:27:52Z` through retries. It checks the [boot and project documents](https://pnpm.io/lockfile) against the inclusive cutoff `2026-12-13T00:27:52Z` and requires one GraphQL 17.1.0 resolution before Docker consumes the frozen lockfile. S3 still executes both bundled schemas to catch separate module instances even at one version.
- **Existing peer mismatch.** Installed `graphql-request@7.4.0` declares GraphQL 14–16 (`node_modules/graphql-request/package.json:64–65`). The current lock already pairs it with 17.1.0 (`pnpm-lock.yaml:5632`). S1 records warnings. The TypeScript shim only redirects TypeScript imports (`scripts/resolve-typescript6.cjs`). Client compatibility still needs the S3 tests.
- **Schema and cache.** Both servers use `makeExecutableSchema`. The [November 25 release](https://github.com/ardatan/graphql-tools/releases/tag/release-1795615067644) lists the planned 11.0.10, up from installed 11.0.6. Neither server enables the [response cache plugin](https://github.com/graphql-hive/graphql-yoga/releases) (4.1.1 to 4.2.0).

## Partial data and HTTP errors

Money omits `onError`, sets `errorPolicy: "all"`, requires a report object and identifies failed sections by error path (`lib/gql-request-with-circuit.ts:51–74`, `lib/money-query-options.ts:395–406`). S3 retains the sibling-data and client assertions in `lib/graphql/money-security-regression.test.ts:30–47` and `lib/money-command-reports.test.ts:5–31`. T3 covers HTTP parsing and production masking beyond those tests.

Installed Yoga 6.1.1 rejects unknown non-null parameters (`node_modules/graphql-yoga/esm/plugins/request-validation/use-check-graphql-query-params.js:2–31`). The [6.2.0 release](https://github.com/graphql-hive/graphql-yoga/releases/tag/graphql-yoga%406.2.0) and [upstream HTTP tests](https://github.com/graphql-hive/graphql-yoga/pull/4648/files) support these expectations for JSON POSTs with `Accept: application/graphql-response+json` on both routes.

| Top-level `onError` | Expected result |
|---|---|
| Omitted and explicit `"PROPAGATE"` | HTTP 200, `data.__typename === "Query"`, protected field null and one error at that field’s path. |
| `"HALT"` | HTTP 200, `data: null` and one execution error. |
| `"NULL"` and `"BOGUS"` | HTTP 400 before execution, respectively `ON_ERROR_UNSUPPORTED` and `BAD_REQUEST`. No operation data. |

Both protected fields are nullable. Money maps anonymous access to `UNAUTHORIZED`. Baby checks access before its catch block. The [analysis](02-analysis.md#reach-blast-radius) records masked `INTERNAL_SERVER_ERROR` for Baby as a baseline observation (`lib/graphql/{money,baby}-typeDefs.ts:251,308`, `money-resolvers.ts:920–931`, `map-service-error.ts:9`, `baby-resolvers.ts:211–225`, `baby-context.ts:173–183`).

## Next.js and production safeguards

- **Routes.** All five `app/api/graphql/**/route.ts` handlers export POST and inherit Node.js. The installed Next 16.4.6 guides under `node_modules/next/dist/docs/01-app/` cover the default runtime (`runtime.md:18`) and uncached POST (`15-route-handlers.md:51`). The [16.5.1 route guide](https://raw.githubusercontent.com/vercel/next.js/v16.5.1/docs/01-app/01-getting-started/15-route-handlers.mdx) retains that caching rule. `proxy.ts:16–29` excludes these routes. T3 exercises `/api/graphql` and `/api/graphql/baby`. Earlier direct Yoga 404s for the [three Money aliases](../../../docs/API.md#graphql) leave their standalone Next behavior to verify separately.
- **Error correlation.** Both HTTP handlers retain auth, CSRF, rate limits and header merging (`lib/graphql/http-handler.ts`, `baby-http-handler.ts`). Compare every GraphQL error’s `extensions.requestId` with the nonempty **response** `x-request-id`. The wrappers start with fresh headers, so the inbound example at `03-design.md:194` need not be echoed.
- **Disclosure and limits.** T3 checks production masking, rejection of `__schema` and `__type`, and each [Armor](https://github.com/Escape-Technologies/graphql-armor/releases) limit independently (10 levels, 1,000 tokens, 15 aliases). Check error bodies for leaked details even on HTTP 200 (`lib/graphql/money-yoga.ts:55–135`, `baby-yoga.ts:27–107`).

**Verification boundary.** This verdict covers the design. The regenerated lockfile, builds, tests and standalone HTTP results remain for implementation and verification.

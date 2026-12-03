# Skim

**Result:** done

## Findings

### Package & toolchain baseline ([package.json](../../../package.json))
- **Package manager & runtime:** `pnpm@10.5.2`, Node `^22.22.2 || ^24.15.0 || >=26.0.0`.
- **TypeScript / ESLint split:** Root `typescript` is `^7.0.2` (native compiler) with `@typescript/typescript6` (`^6.0.2`) and `scripts/resolve-typescript6.cjs` shimming `eslint` (`10.13.0` + `eslint-config-next@16.4.3` via `@eslint/compat`). `next.config.ts` sets `experimental.useTypeScriptCli: true` and `output: "standalone"`.
- **Overrides:** `pnpm.overrides.graphql` is currently `"^17.0.2"`.
- **Test runners ([scripts/run-unit-tests.mjs](../../../scripts/run-unit-tests.mjs)):** `pnpm test` runs `pnpm exec tsx --import ./scripts/test-env.mjs --test` on `lib`, `components`, `db`, `features` test files, plus a second process with `--experimental-test-module-mocks` for 5 module-mock suites (`pnpm test:module-mocks` runs 4 of those). E2E uses Playwright (`playwright.config.ts`, `workers: 1`, `pnpm dev` webServer against `/baby`).

### Direct & indirect usage of the 14 upgrade targets
1. **`web-push` (`^3.6.7` → `4.0.0`) & `@types/web-push` (`^3.6.4`):**
   - Only imported in [lib/loans-push-server.ts](../../../lib/loans-push-server.ts): `import webpush from "web-push"`, calling `webpush.setVapidDetails(subject, publicKey, privateKey)` and `webpush.sendNotification(...)`.
   - Called exclusively from [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts).
   - **Test coverage gap:** No unit test currently imports or exercises `lib/loans-push-server.ts` or `app/api/cron/loan-reminders/route.ts`.
2. **`graphql` (`^17.0.2` → `17.1.0`), `graphql-yoga` (`^6.0.1` → `6.1.1`), `@graphql-yoga/plugin-response-cache` (`^4.0.1` → `4.1.1`):**
   - Used in [lib/graphql/money-yoga.ts](../../../lib/graphql/money-yoga.ts) (`useResponseCache`, `createYoga`, `GraphQLError`, `visit`, `makeExecutableSchema`, `maxDepthPlugin`, `maxTokensPlugin`, `maxAliasesPlugin`) and [lib/graphql/baby-yoga.ts](../../../lib/graphql/baby-yoga.ts).
   - HTTP wrappers in [lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts) and [lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts) enforce `POST`-only (`405`) and copy `responseHeaders` via `new Response(response.body, { headers: out })`.
   - Both yoga files rely on `@graphql-tools/schema` (`makeExecutableSchema`) and `yoga.getEnveloped({})` to avoid `graphql@17` dual CJS/ESM instance conflicts under `tsx`.
   - `@escape.tech/graphql-armor-max-tokens` (`2.5.1`) wraps `graphql/language/parser`'s `Parser` and proxies `_lexer.advance` using `{ n: 1000 }` (does not use `graphql`'s `maxTokens`/`maxLexicalTokens` parser option).
   - Tested by [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) and [lib/graphql/baby-yoga.test.ts](../../../lib/graphql/baby-yoga.test.ts).
3. **`@tanstack/react-query` (`^5.104.5` → `5.108.4`):**
   - Configured in [lib/get-query-client.ts](../../../lib/get-query-client.ts); used across `lib/*-query-options.ts`, `lib/money-ssr-*.ts`, workspace providers, `app/(shell)/**/page.tsx` (`HydrationBoundary`, `dehydrate`), and dashboard/form client components.
4. **`next` (`16.4.3` → `16.4.6`), `@next/bundle-analyzer`, `@next/swc-darwin-arm64`, `eslint-config-next`:**
   - Configured in [next.config.ts](../../../next.config.ts) (`output: "standalone"`, `serverExternalPackages: ["yahoo-finance2"]`, `experimental.optimizePackageImports`, `redirects()`, `headers()`) and [eslint.config.mjs](../../../eslint.config.mjs) (`fixupConfigRules(nextVitals)`, `fixupConfigRules(nextTs)`).
5. **`tailwindcss` (`^4.3.3` → `4.3.5`) & `@tailwindcss/postcss` (`^4.3.3` → `4.3.5`):**
   - Configured in [postcss.config.mjs](../../../postcss.config.mjs) and [app/globals.css](../../../app/globals.css) (`@import "tailwindcss"`, `@custom-variant dark`, `color-mix(in oklab, ...)` semantic tokens).
6. **`node-forge` (`^1.3.1` / `1.4.0` → `1.4.4`):**
   - Listed in `devDependencies` (used in [lib/apple-wallet/config.test.ts](../../../lib/apple-wallet/config.test.ts) and [lib/apple-wallet/settings-loader.test.ts](../../../lib/apple-wallet/settings-loader.test.ts) via `import forge from "node-forge"` for test X.509 RSA-2048 cert generation) and transitively depended on (`^1.4.0`) by `passkit-generator@3.7.0`.
7. **`yahoo-finance2` (`^4.0.5` → `4.0.6`):**
   - Dynamically imported in [lib/investment-yahoo.ts](../../../lib/investment-yahoo.ts) (`new YahooFinance(...)`, `quote()`, `chart()`), externalized via `serverExternalPackages` in `next.config.ts`.
8. **`dotenv` (`^18.0.9` → `18.0.10`):**
   - Imported via `dotenv/config` in [drizzle.config.ts](../../../drizzle.config.ts) and CLI/perf/migration scripts in `scripts/`.

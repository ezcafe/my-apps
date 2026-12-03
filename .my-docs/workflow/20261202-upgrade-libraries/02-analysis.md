# Analysis

**Result:** done

## Context

This upgrade targets 14 packages in [package.json](../../../package.json) whose latest versions were published before `2026-11-25T13:22:35Z` (1-week bake gate), while leaving 9 newer packages untouched:

| Group | Package(s) | Current → Target | Key upstream release notes (primary sources) | Codebase touchpoints |
|---|---|---|---|---|
| **Web Push (major)** | `web-push` | `^3.6.7` → `4.0.0` | Switched to native ESM (`"type": "module"`, `"main": "src/index.js"`) and class syntax; drops CJS `require()`; no bundled `.d.ts` files ([web-push-libs/web-push releases](https://github.com/web-push-libs/web-push/releases)) | [lib/loans-push-server.ts](../../../lib/loans-push-server.ts), [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts), `@types/web-push` (`^3.6.4`) |
| **GraphQL stack** | `graphql`, `graphql-yoga`, `@graphql-yoga/plugin-response-cache` | `17.0.2` → `17.1.0`, `6.0.1` → `6.1.1`, `4.0.1` → `4.1.1` | `graphql@17.1.0` adds parser bounds (`maxComments`, `maxSourceLength`), empty selection sets, and renames `maxTokens` → `maxLexicalTokens` ([graphql-js v17.1.0](https://github.com/graphql/graphql-js/releases/tag/v17.1.0)); `graphql-yoga@6.1.1` bounds parser/validation caches to 1 MiB, fixes `allowedHeaders` deletion skip, adds HTTP `QUERY` support ([The Guild / graphql-yoga changelog](https://github.com/graphql-hive/graphql-yoga/releases)) | [lib/graphql/money-yoga.ts](../../../lib/graphql/money-yoga.ts), [lib/graphql/baby-yoga.ts](../../../lib/graphql/baby-yoga.ts), [lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts), [lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts), `pnpm.overrides.graphql` |
| **Next.js toolchain** | `next`, `@next/bundle-analyzer`, `@next/swc-darwin-arm64`, `eslint-config-next` | `16.4.3` → `16.4.6` | Auto-compresses uncompressed Route Handler responses (`#101280`), Turbopack dev GC fixes, `create-next-app` Tailwind pin (`#101061`, template only) ([vercel/next.js releases](https://github.com/vercel/next.js/releases)) | [next.config.ts](../../../next.config.ts), [eslint.config.mjs](../../../eslint.config.mjs), all `app/**` routes |
| **Styling** | `tailwindcss`, `@tailwindcss/postcss` | `^4.3.3` → `4.3.5` | `color-mix()` stability without explicit interpolation method, canonicalization perf, HTML comment tolerance, `@tailwindcss/node` `skipLibCheck: false` type fix ([tailwindlabs/tailwindcss CHANGELOG](https://github.com/tailwindlabs/tailwindcss/blob/main/CHANGELOG.md)) | [postcss.config.mjs](../../../postcss.config.mjs), [app/globals.css](../../../app/globals.css) |
| **Client data / SSR** | `@tanstack/react-query` | `^5.104.5` → `5.108.4` | Clears GC timers for removed cache entries (`#12683`) ([TanStack Query v5.108.4](https://github.com/TanStack/query/releases)) | [lib/get-query-client.ts](../../../lib/get-query-client.ts), query options, `HydrationBoundary` pages |
| **Security fix** | `node-forge` | `^1.3.1` (lockfile `1.4.0`) → `1.4.4` | Fixes multi-prime RSA `RSAPrivateKey` parsing in `pki.privateKeyFromPem()` / `pki.privateKeyFromAsn1()` (`CVE-2026-140099` / `GHSA-w73w-hhm4-q25p`) ([digitalbazaar/forge releases](https://github.com/digitalbazaar/forge/releases)) | [lib/apple-wallet/config.test.ts](../../../lib/apple-wallet/config.test.ts), [lib/apple-wallet/settings-loader.test.ts](../../../lib/apple-wallet/settings-loader.test.ts), transitive runtime dep of `passkit-generator@3.7.0` (`^1.4.0`) |
| **Data & env tools** | `yahoo-finance2`, `dotenv` | `4.0.5` → `4.0.6`, `18.0.9` → `18.0.10` | `yahoo-finance2`: incomplete quarterly earnings and schema drift fixes ([gadicc/yahoo-finance2 releases](https://github.com/gadicc/yahoo-finance2/releases)); `dotenv`: separates CLI shebang from `dotenv.parse` for Vite ([motdotla/dotenv releases](https://github.com/motdotla/dotenv/releases)) | [lib/investment-yahoo.ts](../../../lib/investment-yahoo.ts), [drizzle.config.ts](../../../drizzle.config.ts), `scripts/*.mjs` / `scripts/*.ts` |

## Risks

1. **`web-push@4.0.0` ESM + TypeScript 7 type compatibility (High):**
   - [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) uses `import webpush from "web-push";` and `@types/web-push@3.6.4` declares only named exports (plus `import https = require("https")` without `export default`).
   - Once `node_modules/web-push/package.json` declares `"type": "module"`, TypeScript (`moduleResolution: "bundler"` under `typescript@7.0.2`) and `tsx` / Next.js standalone bundling may fail if `web-push@4.0.0`'s ESM `src/index.js` exports do not align with `@types/web-push` or synthetic default interop.
   - **Coverage gap:** No unit test currently imports or tests `lib/loans-push-server.ts` or `app/api/cron/loan-reminders/route.ts`, so a broken import could slip past unit tests if only `typecheck`/`build` isn't exercised at runtime via `tsx`.
2. **`graphql@17.1.0` + `pnpm.overrides.graphql` + dual CJS/ESM instance hazard (Medium):**
   - `package.json` currently overrides `"graphql": "^17.0.2"`. Leaving the override unchanged or allowing mixed `graphql` versions across `@escape.tech/graphql-armor-*` and `@graphql-tools/schema` risks GraphQL dual-instance errors (`GraphQLError` / schema instanceof failures under `tsx`).
   - Verified in `node_modules/@escape.tech/graphql-armor-max-tokens/dist/graphql-armor-max-tokens.esm.js` that `MaxTokensParserWLexer` subclasses `graphql/language/parser`'s `Parser` and proxies `this._lexer`; it does not pass `graphql`'s renamed `maxTokens` option, though `Parser` internal structure must be re-verified by [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) and [lib/graphql/baby-yoga.test.ts](../../../lib/graphql/baby-yoga.test.ts).
3. **`node-forge@1.4.4` transitive alignment (Low–Medium):**
   - `node-forge` appears in `devDependencies` (`^1.3.1`) and as a runtime dependency of `passkit-generator@3.7.0` (`^1.4.0`). Updating `devDependencies["node-forge"]` alone without verifying `pnpm-lock.yaml` resolution for `passkit-generator` could leave the runtime `1.4.0` instance vulnerable.
4. **Verification environment preconditions (Medium):**
   - In [e2e/](../../../e2e/), only `baby-care.spec.ts` and `baby-home-option-b.spec.ts` run without authentication; 7 specs skip unless `E2E_STORAGE_STATE` is set ([e2e/helpers/auth.ts](../../../e2e/helpers/auth.ts)), and [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) skips its RLS test when `DATABASE_URL` is unset.
5. **1-week release age drift if caret ranges resolve newer patches (Low):**
   - Using caret ranges (`^`) during lockfile update could pull releases published after `2026-11-25T13:22:35Z` if any package published a patch in the last 7 days.
6. **Card `Has DB: yes` vs actual upgrade scope (Process):**
   - `00-run.md` currently sets `Has UI / API / DB / auth/PII/schema: yes | yes | yes | no`, even though no DB schema, migrations, Drizzle queries, or DB driver packages (`drizzle-orm`, `drizzle-kit`, `postgres`) are in scope.

## Open questions

1. Should we add a unit test file for [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) to verify `web-push@4.0.0` ESM import and `sendLoanDuePush` behavior under `tsx`, alongside adapting its import/types cleanly?
2. Should `package.json` keep its existing range convention (exact `"16.4.6"` for Next packages, `"^<target>"` for the rest) while pinning exact target versions in `pnpm-lock.yaml`, or switch all 14 packages in `package.json` to exact pins?
3. How should we treat auth/DB-gated tests (`E2E_STORAGE_STATE` E2E specs and `DATABASE_URL` RLS test) under the "verify with full suite" bar?
4. Should `Has DB` be resolved to `no` on the run card (keeping `Has UI: yes` and `Has API: yes`) since no database schema, query, or DB driver changes are in scope?

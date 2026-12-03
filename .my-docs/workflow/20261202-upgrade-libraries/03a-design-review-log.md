# Design review (overall)

**Result:** clean

## Summary

Re-verified [03-design.md](./03-design.md) and [04-tasks.md](./04-tasks.md) after `design-update`. The prior Major dependency-pinning gap (`passkit-generator@3.7.0` transitive `node-forge@1.4.0`) and both Minor hardening gaps are resolved cleanly, and isolated API contract review ([03a-api-contract-review.md](./03a-api-contract-review.md)) is `clean` (`Has DB: no`, so `db-design-review` is not required).

## Findings

### Critical / Major
- None.

### Minor
- None blocking. Keep the [03a-api-contract-review.md](./03a-api-contract-review.md) inspection check in mind during Task 3: if `node_modules/web-push/src/index.js` exports `default` only without named exports, pair `types/web-push.d.ts` with `import webpush from "web-push"`.

## Resolution verification (post `design-update`)

- **Major `node-forge@1.4.4` transitive override (`passkit-generator@3.7.0`):** Resolved in [03-design.md](./03-design.md#L25-L38) and [04-tasks.md](./04-tasks.md#L20-L28). Option A and Task 1 now add `pnpm.overrides["node-forge"]` (`"1.4.4"` in Pass 1 `pnpm install`, restored to `"^1.4.4"` in Pass 2 `pnpm install --lockfile-only`, matching the existing `"joi": "17.13.7"` override in [package.json](../../../package.json#L91-L96)), and require `git diff pnpm-lock.yaml` + `git grep` to confirm `node-forge@1.4.4` replaces `1.4.0` everywhere (including under `passkit-generator@3.7.0`) while leaving all 9 excluded packages untouched.
- **Minor `web-push@4.0.0` runtime ESM test & `this` binding:** Resolved in [03-design.md](./03-design.md#L39-L88) and [04-tasks.md](./04-tasks.md#L11-L42). Case 1 executes `generateVAPIDKeys()` and `generateRequestDetails(...)` (with inline `vapidDetails` options) on the real `web-push@4.0.0` module under `tsx`; `defaultDeps` wraps `webpush.setVapidDetails` and `webpush.sendNotification` on the `webpush` namespace so `WebPushLib` class methods preserve `this`.
- **Minor GraphQL runtime / HTTP `QUERY` tests & `next.config.ts` fallback:** Resolved in [04-tasks.md](./04-tasks.md#L15-L16) and [04-tasks.md](./04-tasks.md#L44-L49). Cases 5–6 add `handleMoneyGraphQL` runtime execution coverage in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) and HTTP `QUERY` → `405` (`Allow: POST`) coverage in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts), while retaining the `serverExternalPackages` fallback for `"web-push"` in [next.config.ts](../../../next.config.ts).

## Cross-cutting checks (verified ok)

- **1-week release age gate (`< 2026-11-25T13:22:35Z`) & package scope:** All 14 target packages (`next`/`eslint-config-next`/`@next/bundle-analyzer`/`@next/swc-darwin-arm64` `16.4.6`, `tailwindcss`/`@tailwindcss/postcss` `4.3.5`, `graphql` `17.1.0`, `graphql-yoga` `6.1.1`, `@graphql-yoga/plugin-response-cache` `4.1.1`, `@tanstack/react-query` `5.108.4`, `node-forge` `1.4.4`, `yahoo-finance2` `4.0.6`, `dotenv` `18.0.10`, `web-push` `4.0.0`) match primary upstream releases before `2026-11-25T13:22:35Z`; the 9 `< 1 week` packages stay unchanged.
- **UI & Design System ([docs/DESIGN_GUIDE.md](../../../docs/DESIGN_GUIDE.md), [app/globals.css](../../../app/globals.css)):** No UI layout, loading skeleton, visx/lightweight-charts, or semantic token regressions; `app/globals.css` `color-mix(in oklab, ...)` tokens align with `tailwindcss@4.3.5` fixes, and [lib/get-query-client.ts](../../../lib/get-query-client.ts) preserves SSR `HydrationBoundary` behavior under `@tanstack/react-query@5.108.4`.
- **TypeScript 7 / ESLint 10 / Test harness ([tsconfig.json](../../../tsconfig.json), [eslint.config.mjs](../../../eslint.config.mjs), [scripts/run-unit-tests.mjs](../../../scripts/run-unit-tests.mjs)):** `lib/loans-push-server.test.ts` runs in the default `pnpm test` pool without modifying shared test runners; `tsconfig.json` `**/*.ts` includes an optional `types/web-push.d.ts` if needed; `eslint.config.mjs` + `scripts/resolve-typescript6.cjs` remain compatible with `eslint-config-next@16.4.6`.
- **TDD task structure ([04-tasks.md](./04-tasks.md)):** 6 named test cases under `## Planned tests` (ready for `tdd-review`), Task 2 (TDD Red) precedes Task 3 (TDD Green), and Task 5 covers the full 6-command verification bar (`typecheck`, `lint`, `test`, `test:module-mocks`, `build`, `test:e2e`).

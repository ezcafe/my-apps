# Test report

**Result:** fail  
**Test path:** lite  
**Updated:** 2026-12-02T23:44Z  
**Smoke source:** Build-verify

## Test-lite summary (after `lens-api`)

- **Core checks & unit suites (5/5 pass, exit 0):**
  - **`pnpm typecheck`:** Passed (exit 0; TypeScript 7 `tsc.js --noEmit`, 0 errors).
  - **`pnpm lint`:** Passed (exit 0; 0 errors, 53 pre-existing warnings).
  - **`pnpm test`:** Passed (exit 0; default pool `1660` tests / `591` suites → `1633` passed, `0` failed, `27` skipped due to unset `DATABASE_URL`; module-mock pool `24` tests / `5` suites → `24` passed, `0` failed, `0` skipped).
  - **`pnpm test:module-mocks`:** Passed (exit 0; `23` tests / `4` suites → `23` passed, `0` failed, `0` skipped).
  - **`pnpm build`:** Passed (exit 0; `Next.js 16.4.6 (Turbopack)`, `78/78` static pages generated after clearing stale `.next` cache from earlier sandboxed build attempt; `BypassSandbox: true` required for `next/font/google`).
- **Playwright E2E (`pnpm test:e2e`):** Exited `1` (`144` tests → `102` passed, `40` skipped due to unset `E2E_STORAGE_STATE`, `2` failed; `BypassSandbox: true` required to bind `localhost:3000`).
  - **Both failures are pre-existing / unrelated to the library upgrades:**
    1. [e2e/baby-care.spec.ts:1654](../../../e2e/baby-care.spec.ts#L1654) — `EN ↔ VI toggles from settings`
    2. [e2e/baby-home-option-b.spec.ts:2894](../../../e2e/baby-home-option-b.spec.ts#L2894) — `Vietnamese: Custom modal, birth prompt, and home controls`
  - **Root cause proof:** Commit `ccd733a` (`HEAD`, prior to this workflow) set `style === "2036"` as default in [components/settings/settings-page-layout.tsx](../../../components/settings/settings-page-layout.tsx#L136-L207), which renders all settings sections in a vertical stack without `<SettingsSidebar>`. Both E2E tests still wait for a sidebar button (`page.getByRole("button", { name: /language|ngôn ngữ/i })`), while the Playwright page snapshot ([error-context.md](../../../test-results/baby-care-Baby-Care-smoke-EN-%E2%86%94-VI-toggles-from-settings-chromium/error-context.md)) confirms `/baby/settings` renders the `Language` radiogroup (`English` / `Tiếng Việt`) and our updated `<Link>` / `Export all` links cleanly.
  - **Upgrade impact:** **0** upgrade-related failures across all `1,680` non-skipped unit/mock tests, `typecheck`, `lint`, `build`, and all `102` other runnable E2E tests.

## Build-verify summary

- **Dependency upgrades (14 packages + 2 overrides):** Updated `next` (`16.4.6`), `eslint-config-next` (`16.4.6`), `@next/swc-darwin-arm64` (`16.4.6`), `@next/bundle-analyzer` (`^16.4.6`), `tailwindcss` (`^4.3.5`), `@tailwindcss/postcss` (`^4.3.5`), `graphql` (`^17.1.0` + `pnpm.overrides.graphql: "^17.1.0"`), `graphql-yoga` (`^6.1.1`), `@graphql-yoga/plugin-response-cache` (`^4.1.1`), `@tanstack/react-query` (`^5.108.4`), `node-forge` (`^1.4.4` + `pnpm.overrides["node-forge"]: "^1.4.4"` resolving `passkit-generator@3.7.0` transitive `node-forge` to `1.4.4`), `yahoo-finance2` (`^4.0.6`), `dotenv` (`^18.0.10`), and `web-push` (`^4.0.0`), leaving all 9 excluded packages untouched in [pnpm-lock.yaml](../../../pnpm-lock.yaml).
- **Web Push ESM migration:** Adapted [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) to `web-push@4.0.0` named ESM exports (`import * as webpush from "web-push"`) with `LoanPushDeps` optional DI seam and `this`-preserving namespace wrappers; added [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts) (`4/4` pass, exercising real `generateVAPIDKeys()` and `generateRequestDetails(...)` under `tsx`).
- **GraphQL runtime & HTTP `QUERY` guard:** Added runtime `handleMoneyGraphQL` pipeline execution check in [lib/graphql/money-yoga.test.ts](../../../lib/graphql/money-yoga.test.ts) and HTTP `QUERY` → `405` (`Allow: POST`) check in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts).
- **ESLint 16.4.6 compatibility fix:** Fixed 8 `@next/next/no-html-link-for-pages` errors triggered by `eslint-config-next@16.4.6` across 5 settings components ([components/baby-settings-page.tsx](../../../components/baby-settings-page.tsx), [components/loans-settings/loans-settings-notifications.tsx](../../../components/loans-settings/loans-settings-notifications.tsx), [components/money-settings/money-settings-accounts.tsx](../../../components/money-settings/money-settings-accounts.tsx), [components/money-settings/money-settings-categories.tsx](../../../components/money-settings/money-settings-categories.tsx), [components/money-workspace-settings.tsx](../../../components/money-workspace-settings.tsx)) by switching internal page links (`/baby/import/all`, `/loans/import/all`) to `next/link` `<Link>` and adding `download` to `/api/*/export/*` anchor links.

## Smoke

- **Smoke source:** Build-verify
- **`pnpm typecheck`:** Passed (exit 0; TypeScript 7 `tsc.js --noEmit`).
- **`pnpm lint`:** Passed (exit 0; 0 errors, 53 pre-existing warnings).
- **`pnpm test`:** Passed (exit 0; default pool `1660` tests / `591` suites → `1633` passed, `0` failed, `27` skipped due to unset `DATABASE_URL`; module-mock pool `24` tests / `5` suites → `24` passed, `0` failed).
- **`pnpm test:module-mocks`:** Passed (exit 0; `23` tests / `4` suites → `23` passed, `0` failed).
- **`pnpm build`:** Passed (exit 0; `Next.js 16.4.6 (Turbopack)`, `78/78` static pages generated; `/api/cron/loan-reminders` bundles cleanly with `web-push@4.0.0` without needing `serverExternalPackages`).
- **`pnpm test:e2e` (diagnostic pre-review run):** `144` tests → `102` passed, `40` skipped (unset `E2E_STORAGE_STATE`), `2` failed (`e2e/baby-care.spec.ts:1654` and `e2e/baby-home-option-b.spec.ts:2894` — pre-existing `ccd733a` `2036` default `SettingsPageLayout` omitting `SettingsSidebar` button `/language|ngôn ngữ/i` on `/baby/settings`). See [06-test-log.md](./06-test-log.md).

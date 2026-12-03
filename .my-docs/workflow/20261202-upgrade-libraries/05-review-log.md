# Code review log

**Overall Result:** clean  
(file-top alone never pays Review clean)

## Adversarial

**Result:** clean

### Scope & live grounding
- **Diff reviewed:** `package.json`, `pnpm-lock.yaml`, `lib/loans-push-server.ts`, `lib/loans-push-server.test.ts`, `lib/graphql/money-yoga.test.ts`, `lib/api-http-transport.test.ts`, and the 5 ESLint `16.4.6` settings component fixes (`components/baby-settings-page.tsx`, `components/loans-settings/loans-settings-notifications.tsx`, `components/money-settings/money-settings-accounts.tsx`, `components/money-settings/money-settings-categories.tsx`, `components/money-workspace-settings.tsx`).
- **Live sources verified:** `web-push@4.0.0` native ESM (`"type": "module"`, named exports in `node_modules/web-push/src/index.js`), `next@16.4.6` Route Handler auto-compression + `@next/next/no-html-link-for-pages`, `graphql-yoga@6.1.1` (1 MiB parser/validation cache bound + `QUERY` method from `6.1.0`), `graphql@17.1.0`, and `node-forge@1.4.4` (`CVE-2026-140099` / `GHSA-w73w-hhm4-q25p` multi-prime RSA private key rejection).

### Findings
- **Critical / Major:** None.
- **Minor (non-blocking):**
  1. **Module-level VAPID state in `web-push`:** `ensureVapidConfigured` in [lib/loans-push-server.ts](../../../lib/loans-push-server.ts#L21-L30) still configures module-global `vapidDetails` via `setVapidDetails` (pre-existing behavior, unchanged). Safe because [app/api/cron/loan-reminders/route.ts](../../../app/api/cron/loan-reminders/route.ts#L23-L29) loops sequentially using a single set of `process.env` VAPID keys, and [lib/loans-push-server.test.ts](../../../lib/loans-push-server.test.ts#L70-L76) isolates its real `generateRequestDetails` test with inline `vapidDetails`.
  2. **Template-literal links in settings tables:** [components/baby-settings-page.tsx](../../../components/baby-settings-page.tsx#L327-L338) and [components/loans-settings/loans-settings-notifications.tsx](../../../components/loans-settings/loans-settings-notifications.tsx#L160-L185) still use `<a href={...}>` for per-kind dynamic template-literal routes (not flagged by `@next/next/no-html-link-for-pages`); static `/baby/import/all`, `/loans/import/all`, and static `/api/*/export/*` links were updated cleanly to `<Link>` and `<a download>`.
  3. **Baby GraphQL `QUERY` guard test parity:** `handleBabyGraphQLHttp` in [lib/graphql/baby-http-handler.ts](../../../lib/graphql/baby-http-handler.ts#L22-L27) carries the exact same `request.method !== "POST"` → `405` (`Allow: POST`) guard as [lib/graphql/http-handler.ts](../../../lib/graphql/http-handler.ts#L26-L31) (verified by inspection), while the new `QUERY` test in [lib/api-http-transport.test.ts](../../../lib/api-http-transport.test.ts#L89-L109) directly exercises `handleMoneyGraphQLHttp`.

## Quality

**Result:** clean

### Five-axis review
- **Correctness:** `pnpm typecheck` (0 errors), `pnpm lint` (0 errors, 53 pre-existing warnings), `lib/loans-push-server.test.ts` (4/4 pass), `lib/graphql/money-yoga.test.ts` (5 pass, 1 skipped due to unset `DATABASE_URL`), and `pnpm test:module-mocks` (23/23 pass across 4 suites including `lib/api-http-transport.test.ts`) all pass. `pnpm-lock.yaml` resolves `node-forge@1.4.4` (zero `1.4.0` entries remain, `passkit-generator@3.7.0` points to `1.4.4`), single `graphql@17.1.0` across all GraphQL packages, and leaves all 9 excluded <1-week packages untouched.
- **Readability & Architecture:** Minimal, idiomatic diff. `LoanPushDeps` optional DI parameter (`deps = defaultDeps`) with `this`-preserving namespace wrappers avoids touching caller signatures, shared test runner (`scripts/run-unit-tests.mjs`), `next.config.ts` `serverExternalPackages`, or adding unnecessary `any` casts / `types/web-push.d.ts` files.
- **Security:** `node-forge@1.4.4` remediates `CVE-2026-140099` / `GHSA-w73w-hhm4-q25p`; pre-auth `405` guard prevents `graphql-yoga@6.1.1` `QUERY` requests from bypassing `POST`-only CSRF/auth checks; 1-week bake gate exclusion of 9 unbaked packages preserved strictly.
- **Performance:** `graphql-yoga@6.1.1` bounds default parser/validation caches to 1 MiB, and `next@16.4.6` adds automatic gzip compression for uncompressed Route Handler responses.
- **Simplification:** No redundant wrappers or dead config added (`serverExternalPackages` and custom `.d.ts` fallbacks were properly omitted once `next build` and `@types/web-push@3.6.4` passed cleanly).

## Merged

**Result:** clean (copied from `05-lens-api.md` — plan 1)

# Idea / framing

**Result:** done

## Intent

Upgrade eligible project dependencies in [package.json](../../../package.json) to their latest versions published more than one week ago (before `2026-11-25T13:22:35Z`). Keep all existing product features working and adapt code, types, or config where an upgrade introduces breaking changes (notably `web-push` `4.0.0` moving to ESM-only).

## Goals

- **Patch and minor updates (13 packages):**
  - **Next.js 16.4.3 → 16.4.6** (`next`, `@next/bundle-analyzer`, `@next/swc-darwin-arm64`, `eslint-config-next`) — route handler gzip compression and Turbopack GC fixes (released `2026-11-09`, [Vercel Next.js GitHub Releases](https://github.com/vercel/next.js/releases)).
  - **Tailwind CSS 4.3.3 → 4.3.5** (`tailwindcss`, `@tailwindcss/postcss`) — `color-mix()` stability, canonicalization performance, HTML comment parsing, and `@tailwindcss/node` declaration fixes (released `2026-11-06`).
  - **GraphQL stack:** `graphql` `17.0.2` → `17.1.0` (released `2026-11-04`, parser limits and empty selection sets), `graphql-yoga` `6.0.1` → `6.1.1` (released `2026-11-23`, 1 MiB parser/validation cache bound and `allowedHeaders` fix), and `@graphql-yoga/plugin-response-cache` `4.0.1` → `4.1.1` (released `2026-11-23`). Also align the `pnpm.overrides.graphql` entry in [package.json](../../../package.json) if needed.
  - **TanStack Query:** `@tanstack/react-query` `5.104.5` → `5.108.4` (released `2026-11-23`, GC timer cleanup for removed cache entries).
  - **Security fix:** `node-forge` `^1.3.1` (lockfile `1.4.0`) → `1.4.4` (released `2026-11-23`, fixes CVE-2026-140099 / GHSA-w73w-hhm4-q25p in multi-prime RSA private key parsing).
  - **Market data and env tooling:** `yahoo-finance2` `4.0.5` → `4.0.6` (released `2026-11-08`, `quoteSummary` incomplete earnings and schema drift fixes) and `dotenv` `18.0.9` → `18.0.10` (released `2026-11-09`, Vite `dotenv.parse` shebang separation).
- **Major update (1 package):**
  - **`web-push` `3.6.7` → `4.0.0`** (released `2026-11-06`) — transitions to an ESM-only package (`"type": "module"`, `"main": "src/index.js"`); verify compatibility with [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) and `@types/web-push` (`^3.6.4`).
- **Keep behavior stable:** Update any affected imports, configs, or tests so existing behavior stays unchanged and checks pass.

## Non-goals

- Upgrading the 9 packages whose latest release is less than 1 week old (`@escape.tech/graphql-armor-max-aliases`, `@escape.tech/graphql-armor-max-depth`, `@escape.tech/graphql-armor-max-tokens`, `@graphql-tools/schema`, `@types/node`, `@types/react`, `@playwright/test`, `eslint`, `postgres`).
- Adding new product features, UI redesigns, or database schema changes.
- Replacing or consolidating libraries outside this upgrade list.

## Anti-goals

- Upgrading packages released within the last 7 days (violates the 1-week bake rule).
- Leaving `package.json`, `pnpm-lock.yaml`, or app code in a partially broken or unverified state.
- Silencing type or test errors with unsafe casts or skipped assertions instead of fixing real breakages.

## Constraints

- **1-week release age gate:** Only upgrade to versions published before `2026-11-25T13:22:35Z`.
- **Pipeline gates:** Mode `full`, review profile `lite`; Gate B and Gate C require explicit user approval before code/merge.
- **No secret exposure:** Never read or commit `.env` files or secrets.

## Has UI (tentative)

yes — `next`, `tailwindcss`, `@tailwindcss/postcss`, and `@tanstack/react-query` affect UI rendering, styling, and client data hydration.

## Shared understanding

- [x] User confirmed (brainstorm hard-gate) — `ideation-confirmed` (`2026-12-02`)

### Playback

- **Ask:** Upgrade all 14 eligible packages whose latest version is older than 1 week (13 patch/minor bumps plus `web-push` `4.0.0` major), while skipping the 9 packages released in the last 7 days.
- **Key risk area (marked guess):** `web-push` `4.0.0` switches to ESM-only and does not bundle its own `.d.ts` files, so [lib/loans-push-server.ts](../../../lib/loans-push-server.ts) (plus `@types/web-push` and `tsx` / Next.js server bundling) may need import or type adjustments. GraphQL `17.1.0` + `graphql-yoga` `6.1.1` also touch `pnpm.overrides.graphql` and the dual CJS/ESM guard noted in [lib/graphql/money-yoga.ts](../../../lib/graphql/money-yoga.ts) and [lib/graphql/baby-yoga.ts](../../../lib/graphql/baby-yoga.ts).
- **Guess on "done":** `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:module-mocks`, `pnpm build`, and targeted `pnpm test:e2e` pass with no regressions.

### Open question for user

Should we include the **`web-push` `3.6.7` → `4.0.0`** major ESM-only upgrade in this batch (adapting imports/types if needed) alongside the 13 minor/patch updates, and does passing `typecheck`, `lint`, unit tests, `build`, and E2E match what "done" looks like to you? *(You can also reply "just start" if you want to skip further ideation questions.)*

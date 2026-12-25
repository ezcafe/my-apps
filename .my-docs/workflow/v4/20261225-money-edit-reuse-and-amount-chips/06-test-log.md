# Test log

**Result:** success
**Test path last run:** lite
**Smoke source:** Build-verify  
**Updated:** 2026-12-25T14:23:35+07:00
**Verified revision:** worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814
**Smoke updated:** none  
**Smoke revision:** none

## Smoke

Build-verify evidence only. It does not replace independent Smoke.

## Suite / e2e

- `pnpm test` — fresh test-lite run; exit 0, 1,890 tests passed, 0 failed, 71 skipped.
- `pnpm typecheck` — exit 0.
- `pnpm lint` — exit 0, 0 errors and 50 existing warnings; no warning on changed files.
- `E2E_STORAGE_STATE=e2e/.auth/user.json E2E_WEB_SERVER_COMMAND='pnpm exec next dev --webpack --hostname localhost' pnpm exec playwright test e2e/money.spec.ts --grep 'VND amount shortcuts|detail Edit'` — fresh test-lite run; 2 passed in Chromium (27.7s). The successful run used approved elevated access for the local server/browser.

## Acceptance evidence

| Case from 04 | Required | Command or procedure | Red → Green & boundary check | Outcome and evidence | Paths, contract or fixture exercised | Tested state and environment | Tested revision | Evidence reference | Planned inputs |
|--------------|----------|----------------------|------------------------------|----------------------|--------------------------------------|------------------------------|-----------------|--------------------|----------------|
| T1 | yes | `pnpm test` | Red: helper/markup test failed when shared component was absent. Green: helper composition and SSR markup passed. | PASS — empty VND disables both shortcuts; USD omits them; helper appends the selected zeros. Fresh test-lite `pnpm test` exited 0 at 2026-12-25T14:16:50+07:00. | `money-quick-entry-fields.tsx`, `.test.ts`, VND suffix helper | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite unit run, 2026-12-25T14:16:50+07:00 | 6aa66c1e5fabea0e7a1261664946bb95b0c945840aedaab50995c380ec195069 |
| T2 | yes | `pnpm test` | Red: command-center seam expected `MoneyQuickEntryFields` but found the original inline field. Green: shared field assertion passed. | PASS — `/money/new` uses the shared quick entry fields. Fresh test-lite `pnpm test` exited 0 at 2026-12-25T14:16:50+07:00. | `money-command-center.tsx`, `.test.ts` | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite unit run, 2026-12-25T14:16:50+07:00 | b9da02d00f1a3bdbde01bfea5cf3dda1a123526b27d39cccca451db5567bda69 |
| T3 | yes | `pnpm test` | Red: edit-form seam failed against the original form. Green: shared fields, VND parsing, finish-success branches, and skeleton checks passed. | PASS — shared fields and matching loading skeleton are wired into edit form. Fresh test-lite `pnpm test` exited 0 at 2026-12-25T14:16:50+07:00. | `transaction-edit-form.tsx`, `money-analytics-skeleton.tsx`, `money-transaction-form-details.test.ts` | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite unit run, 2026-12-25T14:16:50+07:00 | 6c7dce3fd8f963fc5b8147a54ec2697c526ea7027fa1aff72fa3534b6f52c0a7 |
| T4 | yes | `pnpm test` | Red: detail-page seam failed while Edit was a redirect link. Green: inline edit wiring assertion passed. | PASS — detail Edit opens `TransactionEditForm` inline and keeps the detail route. Fresh test-lite `pnpm test` exited 0 at 2026-12-25T14:16:50+07:00. | `money-statement-detail.tsx`, `money-command-center.test.ts` | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite unit run, 2026-12-25T14:16:50+07:00 | b62c44066ed36832063f8f9ff0c0921dcfb576d1469464c3ee4926cb3a5039ea |
| T5 | yes | Focused Playwright command above | Red: original detail route did not expose inline edit; initial delete check exposed a duplicate native confirm. Green: full flow completed and sent update/delete requests. | PASS — VND shortcuts, save, cancel, delete confirmation, and return navigation passed. Fresh test-lite Playwright rerun passed 2 Chromium tests at 2026-12-25T14:16:50+07:00. | `/money/new`, `/money/transactions/<id>`, mocked Money GraphQL queries and mutations | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite focused Playwright, 2026-12-25T14:16:50+07:00 | 46fecfcfc6d98f0c7f4b1e5e5ca12c58a35361a8e91328a63d166c439766c301 |
| S1 | yes | `pnpm test` | Red/Green as recorded by T1/T2. | PASS — shared quick-entry fields render and are used on `/money/new`. Fresh test-lite `pnpm test` exited 0 at 2026-12-25T14:16:50+07:00. | `money-quick-entry-fields.tsx`, `money-command-center.tsx` and tests | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite unit run, 2026-12-25T14:16:50+07:00 | 2e44b01d26969f110fd72667495bbc73587139864d11d4719be8fbd17a3927de |
| S2 | yes | `pnpm test` | Red/Green as recorded by T3. | PASS — edit form reuses the shared fields, parses grouped VND amounts, and has matching skeleton layout. Fresh test-lite `pnpm test` exited 0 at 2026-12-25T14:16:50+07:00. | `transaction-edit-form.tsx`, `money-analytics-skeleton.tsx` and test | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite unit run, 2026-12-25T14:16:50+07:00 | bb8e3bdefd4d61f45a64db2f7670bd4ac1fec14826e814a816775aea2385d7ea |
| S3 | yes | Focused Playwright command above | Red/Green as recorded by T4/T5. | PASS — detail Edit, save, cancel, and delete use inline form and return behavior. Fresh test-lite Playwright rerun passed 2 Chromium tests at 2026-12-25T14:16:50+07:00. | `money-statement-detail.tsx`, `transaction-edit-form.tsx`, `e2e/money.spec.ts` | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite focused Playwright, 2026-12-25T14:16:50+07:00 | 47fec0b70fa62607b4352b070f117dae8716aec16bd8a574ab27d0086fa646b2 |
| UI-1 | yes | Open `/money/new`, 390px and 1280px, light and dark; exercise VND shortcuts, switch account to USD. | Playwright checked rendered controls at all four viewport/theme combinations. | PASS — 44px hit targets, no horizontal overflow, zeros append, and chips disappear for USD. Fresh test-lite Playwright rerun passed 2 Chromium tests at 2026-12-25T14:16:50+07:00. | `/money/new`, VND/USD account fixture, theme preference | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite focused Playwright, 2026-12-25T14:16:50+07:00 | 3c6e051daa7aec1171efa4ca3d95dac485217fa09761bea67bac366aef7c449d |
| UI-2 | yes | Open detail edit at 390px and 1280px, light and dark; check chip, hit target, overflow, cancel, then save/delete. | Playwright checked the rendered edit state in all four viewport/theme combinations and exercised all actions. | PASS — edit stays on detail route; hit target is 44px; no overflow; cancel, save, delete flow passes. Fresh test-lite Playwright rerun passed 2 Chromium tests at 2026-12-25T14:16:50+07:00. | `/money/transactions/<id>`, mocked transaction/account fixtures | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Fresh test-lite focused Playwright, 2026-12-25T14:16:50+07:00 | 8b1a83aecabb0bd231bb7b0d3892d6f3481ea9483962d040d65848f0b24d1a24 |
| CHK-1 | yes | `pnpm lint && pnpm typecheck && pnpm test`; focused Playwright command above | Full unit suite and browser checks passed. | PASS — reused exact-revision lint (0 errors, 50 repo warnings) and typecheck receipts; fresh test-lite `pnpm test` exited 0 and focused Playwright rerun passed 2 Chromium tests at 2026-12-25T14:16:50+07:00. | Owned UI files, unit tests, E2E routes and GraphQL fixtures | local macOS; pnpm; Chromium Playwright; authenticated storage state | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 | Reused exact-revision lint/typecheck receipts; fresh test-lite unit and focused Playwright, 2026-12-25T14:16:50+07:00 | 0f9cb85c07b925bb8e27cb9a6099a18fe027122ec51ef86c209d70a4aed8f16b |

## Build checkpoints

| Slice ID | Gate B generation | Owned paths and inputs checked | Red / Green or baseline / final evidence | Tested state fingerprint |
|----------|-------------------|--------------------------------|-------------------------------------------|--------------------------|
| S1 | 0 | `money-quick-entry-fields.tsx`, `.test.ts`, `money-command-center.tsx`, `.test.ts`, VND suffix helper | Red: absent shared component caused planned test to fail. Green: unit suite passed. | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 |
| S2 | 0 | `transaction-edit-form.tsx`, `money-analytics-skeleton.tsx`, form detail tests | Red: original form failed planned shared-field assertions. Green: unit suite passed. | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 |
| S3 | 0 | `money-statement-detail.tsx`, `e2e/money.spec.ts` and detail flow | Red: original detail link failed planned inline Edit assertion. Green: full unit and focused E2E passed. | worktree:dd457d29a84dc48c5112eee335ad28c582e477ad8e3454fb204cf05c4de58814 |

## Plan corrections

| Correction ID | Affected slice or check IDs | Original instruction | Repo evidence | Chosen correction, rationale, and consequence if wrong |
|---------------|-----------------------------|----------------------|---------------|-------------------------------------------------------|

## Failure investigations

| Stage and attempt | Command or procedure, failure and evidence | Classification | Hypothesis, check and result |
|-------------------|--------------------------------------------|----------------|------------------------------|
| Build recovery, inline | Focused Playwright detail flow: clicking the custom Delete confirmation did not send the mutation. | Regression | `handleDelete` also opened a native `window.confirm`; Playwright dismissed the second prompt. Detail mode now uses the visible custom confirmation only. Re-run: detail delete mutation and return navigation passed. |
| Build recovery, inline | Focused Playwright VND check: dark theme was not applied after an immediate settings navigation. | Test setup | Theme transition in settings was asynchronous across route navigation. E2E now writes the app's `workspace_theme` preference then reloads. Re-run: light and dark checks passed at both widths. |
| Build recovery, card reconciliation | Initial combined settlement was blocked because the approved inline execution had no bound writer attempt; checks themselves passed. | workflow tooling | Writer metadata is required for a schema-2 card. Record the Codex model plan and bound Build attempt, rerun planned checks, then use combined settlement. |

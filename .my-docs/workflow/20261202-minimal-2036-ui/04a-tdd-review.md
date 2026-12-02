Result: clean

# 04a — TDD Plan Review: Minimal 2036 App UI Redesign

## Coverage Assessment (`04-tasks.md` vs `03-design.md`)

All 5 tasks in [04-tasks.md](04-tasks.md) have concrete unit and E2E test plans mapped to the requirements in [03-design.md](03-design.md):

1. **Task 1 — 2036 Theme Preset & Chart Palette:**
   - **Unit:** `lib/theme-init-script.test.ts` covers `"2036"` default, `"quiet"` storage override, and `resolveThemePreference()`.
   - **Unit:** `lib/theme-chart-palette.test.ts` covers `chartPaletteFor("2036", "dark" | "light")` (8 valid hex colors) and `colorByIndex` wrapping.
   - **E2E:** Style preset switching (`2036` <-> `Quiet`) and light/dark mode checks are covered in Task 5 E2E and Verification Gates.
2. **Task 2 — Natural-Language Input & Impact Preview (`/money/new`):**
   - **Unit:** `lib/money-nl-parser.test.ts` covers amounts (`$24.50`, `420k`, `25m`), split hint, empty/invalid input, and category/account matching.
   - **E2E:** `e2e/money-2036-new.spec.ts` covers live token pills, impact strip, keypad toggle, and `Confirm & Route`.
3. **Task 3 — Chronological Transaction Stream (`/money`):**
   - **Unit:** `lib/money-stream-group.test.ts` covers chronological date grouping, daily net cash-flow delta, and `Needs Review` / `Recurring` filters.
   - **E2E:** `e2e/money-2036-stream.spec.ts` covers sticky date headers, mode toggles, inline row expansion without modal, and `"Full edit"` link.
4. **Task 4 — Predictive Horizon Scrubber & 3 Insight Cards (`/money/insights`):**
   - **Unit:** `lib/money-horizon-projection.test.ts` covers `30D`, `1Y`, `Debt-Free Horizon` projections, 3 insight card metrics, and empty-data edge cases.
   - **E2E:** `e2e/money-2036-insights.spec.ts` covers hero metric, period switch, 3 insight cards, and `"More breakdowns"` disclosure.
5. **Task 5 — Single-Column Hairline Settings (`/settings` & `/money/settings`):**
   - **Unit:** `lib/money-2036-prefs.test.ts` covers `localStorage` read/write/clamp for `Autonomous Rules & Preferences`.
   - **E2E:** `e2e/money-2036-settings.spec.ts` covers single-column layout, instant search filtering, style preset switch, and compact Money sub-route links.

## Non-Blocking Recommendations for Build Phase

- **`lib/money-nl-parser.test.ts`:** Include a `transfer` kind case (e.g., `"Transfer 500k"`) alongside expense/income/split cases.
- **`e2e/money-2036-new.spec.ts`:** Include a check for `initialKind` / `initialInstrumentId` query-param deep-link pre-population and `"All fields"` auto-expansion.
- **`e2e/money-2036-stream.spec.ts`:** Verify that `"bills"` / `"savings"` presets (or `quiet` style) still render the classic ledger layout.

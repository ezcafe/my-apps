# 04 — Tasks: `/money` 2036 App & Device-Ready UI Upgrade

- **Result:** `done` *(TDD-ready after Grill Q1–Q3 settled)*

## Planned Implementation Tasks (after Gate B)

1. **2036 Display, Foldable & Accessibility Tokens (`app/globals.css`)**
   - Add `@media (color-gamut: p3)` `oklch()` accent/ring tokens for `:root[data-style="2036"]` (light & dark).
   - Add `@media (prefers-contrast: more)` and `@media (forced-colors: active)` accessibility rules.
   - Add `@media (horizontal-viewport-segments: 2)` foldable hinge-safe layout utility (`money-foldable-safe`).
   - Add scoped `::view-transition-old(money-command-content)` / `::view-transition-new(money-command-content)` rules respecting `prefers-reduced-motion: reduce`.

2. **Command Center Ergonomics, Container Sizing & View Transitions (`components/money-command-center.tsx`)**
   - Add `@container` on the `max-w-4xl` command-center wrapper and replace `p-3 sm:p-4` with fluid `p-[clamp(0.75rem,2.5cqi,1.25rem)]`.
   - Wire `withViewTransition` (from `@/lib/microinteractions`) in `handleSetCommand` only when `!prefersReducedMotion()` and the parsed mode changes (avoiding per-keystroke flicker), and set `view-transition-name: money-command-content` on the active mode content wrapper.
   - Add global `/` and `⌘K` (`Ctrl+K`) `keydown` listener to focus `#money-command-input` when focus is not already inside an editable element (`INPUT`, `TEXTAREA`, `SELECT`, `isContentEditable`).
   - Hide `<kbd>` shortcut badges on touch-only devices (`[@media(pointer:coarse)_and_(hover:none)]:hidden`) and add `[@media(pointer:coarse)]:min-h-11` alongside `min-h-9` on quick-jump chips.

3. **Skeleton Parity (`components/money-analytics-skeleton.tsx`)**
   - Update `MoneyCommandCenterSkeleton` to match the `@container` wrapper and fluid `p-[clamp(0.75rem,2.5cqi,1.25rem)]` padding of `MoneyCommandCenter`.

4. **TDD Unit & Static Verification (`components/money-command-center.test.ts` + targeted checks)**
   - **Failing tests first (TDD):** add assertions in `components/money-command-center.test.ts` for `@container` + `clamp(` fluid padding in both `MoneyCommandCenter` and `MoneyCommandCenterSkeleton`, `withViewTransition` + `prefersReducedMotion`, global `/` / `⌘K` listener, `pointer: coarse` `min-h-11` & `<kbd>` hiding, and `globals.css` `color-gamut: p3` / `prefers-contrast: more` / `forced-colors: active` / `horizontal-viewport-segments: 2`.
   - Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and verify light/dark mode parity.

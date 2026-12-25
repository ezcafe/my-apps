# 03 — Design: `/money` 2036 App & Device-Ready UI Upgrade

- **Result:** `done` *(Grill settled: `frontier-empty` in `02b-grill.md`)*

## Option A — Balanced In-Place 2036 Polish (Recommended — Selected)

- **Explanation:** Upgrade `MoneyCommandCenter`, `MoneyCommandCenterSkeleton`, and `app/globals.css` in place using `@container` fluid sizing (replacing `sm:p-4`), `withViewTransition` on mode switches, global `/` + `⌘K` (`Ctrl+K`) keyboard focus, `pointer: coarse` touch ergonomics (`min-h-11` targets + hiding `<kbd>` on touch-only screens), and CSS display/accessibility media queries (`prefers-contrast: more`, `forced-colors: active`, `color-gamut: p3` `oklch()`, `horizontal-viewport-segments: 2`).
- **Concrete example:**
  - `components/money-command-center.tsx`:
    - Add `@container` on the centered `max-w-4xl` wrapper and replace `p-3 sm:p-4` with `p-[clamp(0.75rem,2.5cqi,1.25rem)]`.
    - Quick-jump chips use `min-h-9 [@media(pointer:coarse)]:min-h-11` (preserving the desktop `min-h-9` test contract while giving touch users 44px targets), and `<kbd>` badges use `[@media(pointer:coarse)_and_(hover:none)]:hidden`.
    - Add a `useEffect` global `keydown` listener for `/` and `(metaKey || ctrlKey) && key.toLowerCase() === "k"` to focus `#money-command-input` when `document.activeElement` is not an `INPUT`, `TEXTAREA`, `SELECT`, or `isContentEditable`.
    - Trigger `withViewTransition` (from `lib/microinteractions.ts`) only when `!prefersReducedMotion()` and the command mode actually changes (e.g. chip toggle, clear, or mode transition), avoiding per-keystroke flicker; tag the active mode content wrapper with `view-transition-name: money-command-content`.
  - `app/globals.css`:
    - Add `@media (color-gamut: p3)` `oklch()` accent/ring tokens under `:root[data-style="2036"]` (light & dark).
    - Add `@media (prefers-contrast: more)` border/muted contrast boost and `@media (forced-colors: active)` system color rules.
    - Add `@media (horizontal-viewport-segments: 2)` hinge-safe spacing using `env(viewport-segment-width 0 0)` / `env(viewport-segment-left 1 0)` for dual-screen foldables.
    - Add `::view-transition-old(money-command-content)` / `::view-transition-new(money-command-content)` rules respecting `prefers-reduced-motion: reduce`.
  - `components/money-analytics-skeleton.tsx`:
    - Mirror `@container` on `max-w-4xl` and `p-[clamp(0.75rem,2.5cqi,1.25rem)]` in `MoneyCommandCenterSkeleton` for zero CLS.
- **Pros:** Preserves the calm single-column 2036 mental model, keeps all existing `money-command-center.test.ts` contracts intact, zero extra dependencies, full light/dark + skeleton parity.
- **Cons:** Does not introduce a multi-pane desktop/foldable split layout.

## Option B — Adaptive Multi-Pane Split on Wide & Foldable Screens

- **Explanation:** Keep Option A's tokens, View Transitions, and input ergonomics, and additionally split `MoneyCommandCenter` into a 2-column master/detail layout at `@container (width > 64rem)` or `@media (horizontal-viewport-segments: 2)` (command bar + summary/list on left, active stream/detail on right).
- **Concrete example:** `@container (width > 64rem)` switches the outer `max-w-4xl` wrapper to `max-w-6xl grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]`.
- **Pros:** Uses wide/foldable screen real estate for side-by-side browsing and transaction entry.
- **Cons:** Breaks the centered `max-w-4xl` calm command-center aesthetic, requires updating `money-command-center.test.ts` and `MoneyCommandCenterSkeleton` for dual-column geometry, and adds visual density.

## Recommendation

**Option A (Balanced In-Place 2036 Polish)** is selected per Grill Q1–Q3: it delivers 80% of the 2036 craft, device readiness, and ergonomics gains while keeping `/money` calm, predictable, and 100% compliant with `DESIGN_GUIDE.md` and existing tests.

## Primary References (MDN 2026)

- CSS Container Queries & `cqi`: <https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries>
- Viewport Segments (`horizontal-viewport-segments`, `env(viewport-segment-*)`): <https://developer.mozilla.org/en-US/docs/Web/CSS/@media/horizontal-viewport-segments>
- `color-gamut: p3` & `oklch()`: <https://developer.mozilla.org/en-US/docs/Web/CSS/@media/color-gamut> · <https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch>
- View Transitions API (`view-transition-name`): <https://developer.mozilla.org/en-US/docs/Web/CSS/view-transition-name>

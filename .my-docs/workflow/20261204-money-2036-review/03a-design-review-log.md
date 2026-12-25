# 03a — Design Review Log: `/money` 2036 App & Device-Ready UI Upgrade

- **Result:** `clean`
- **API contract review:** `skipped` *(Has API = no — Notes-skip)*
- **DB design review:** `skipped` *(Has DB = no — Notes-skip)*
- **Grill check:** `frontier-empty` (`02b-grill.md` settled Q1–Q3)

## Verification Checklist (`AGENTS.md` & `docs/DESIGN_GUIDE.md`)

| Check | Status | Notes |
|-------|--------|-------|
| **Concentric radii** | Pass | Preserves `rounded-[var(--radius-md)]` on outer surfaces and `rounded-[var(--radius-sm)]` on nested chips, badges, and buttons. |
| **Semantic tokens & P3/Contrast** | Pass | Adds `@media (color-gamut: p3)` `oklch()`, `@media (prefers-contrast: more)`, and `@media (forced-colors: active)` in `app/globals.css` under `:root[data-style="2036"]` (light & dark); no hardcoded hex in TSX. |
| **CSS-only microinteractions** | Pass | Uses `withViewTransition` (`lib/microinteractions.ts`) + `prefersReducedMotion()` and scoped `::view-transition-old/new(money-command-content)` with `prefers-reduced-motion: reduce`. |
| **Transition specificity** | Pass | Preserves explicit `transition-[border-color,background-color,color]` and `transition-colors` (no `transition: all`). |
| **Hit areas & input modality** | Pass | Quick-jump chips use `min-h-9 [@media(pointer:coarse)]:min-h-11` (44px touch targets) and hide `<kbd>` hints on touch-only screens (`[@media(pointer:coarse)_and_(hover:none)]:hidden`); clear button keeps `fx-hit-40`. |
| **Fluid `@container` layout** | Pass | Replaces `sm:p-4` with `@container` on `max-w-4xl` and `p-[clamp(0.75rem,2.5cqi,1.25rem)]`; adds `@media (horizontal-viewport-segments: 2)` foldable support. |
| **Skeleton parity** | Pass | `MoneyCommandCenterSkeleton` mirrors `@container` and `p-[clamp(0.75rem,2.5cqi,1.25rem)]` for zero CLS. |
| **Light/dark mode parity** | Pass | Covers both `:root[data-style="2036"]` light and `.dark` tokens. |
| **TDD & verification plan** | Pass | `04-tasks.md` specifies failing-first tests in `components/money-command-center.test.ts` plus `pnpm test`, `pnpm typecheck`, `pnpm lint`, and light/dark verification. |

## Minor Notes for Build (Non-Blocking)

1. **Single `view-transition-name` wrapper:** Wrap the active mode branches in one container with `view-transition-name: money-command-content` so the name is guaranteed unique in the DOM across all mode switches (per MDN View Transitions spec).
2. **`withViewTransition` + `useTransition`:** When `handleSetCommand` detects a mode change and calls `withViewTransition`, ensure the state update flushes for the new snapshot (avoiding an empty transition if `useTransition` defers commit).
3. **Foldable utility parity:** If `.money-foldable-safe` is applied to `MoneyCommandCenter`, apply the same class to `MoneyCommandCenterSkeleton` to preserve layout parity.

## Primary References Verified (MDN 2026)

- CSS Container Queries (`@container`, `cqi`): <https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries>
- Viewport Segments (`horizontal-viewport-segments`, `env(viewport-segment-*)`): <https://developer.mozilla.org/en-US/docs/Web/CSS/@media/horizontal-viewport-segments>
- `color-gamut: p3` & `oklch()`: <https://developer.mozilla.org/en-US/docs/Web/CSS/@media/color-gamut> · <https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/oklch>
- View Transitions API (`view-transition-name`, `prefers-reduced-motion`): <https://developer.mozilla.org/en-US/docs/Web/CSS/view-transition-name>

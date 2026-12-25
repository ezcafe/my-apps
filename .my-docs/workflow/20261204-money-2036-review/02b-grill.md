# 02b — Grill: `/money` 2036 App & Device-Ready Decisions

- **Result:** `frontier-empty`

## Design Tree

1. **Multi-device layout & thumb ergonomics** → **Settled (Q1, Q3)**: Top-anchored command bar with `@container` fluid spacing, `min-h-9 [@media(pointer:coarse)]:min-h-11` touch targets, single centered column (`max-w-4xl`), and hinge-safe foldable spacing (`horizontal-viewport-segments: 2`).
2. **Input ergonomics & shortcuts** → **Settled (Q2)**: Global `/` and `⌘K` (`Ctrl+K`) focus for `#money-command-input` (when focus is not inside an editable field), and hide `<kbd>` shortcut badges on touch-only screens (`pointer: coarse` and `hover: none`).
3. **Visual & motion craft** → **Settled (Ideation)**: Native `withViewTransition` on mode switches (respecting `prefersReducedMotion()`) + `@media (color-gamut: p3)` `oklch()`, `@media (prefers-contrast: more)`, and `@media (forced-colors: active)` tokens in `app/globals.css`.

## Round 1 Frontier Questions & User Answers

- **Q1 (Touch-device command bar placement):** Top-anchored with fluid `@container` spacing & `min-h-11` touch targets (`min-h-9 [@media(pointer:coarse)]:min-h-11` to preserve desktop `min-h-9` contract).
- **Q2 (Keyboard shortcuts & `<kbd>` hint visibility):** Yes — global `/` and `⌘K` (`Ctrl+K`) focus for `#money-command-input`, hide `<kbd>` badges on touch-only screens (`[@media(pointer:coarse)_and_(hover:none)]:hidden`).
- **Q3 (Wide-screen & foldable adaptation):** Single centered column (`max-w-4xl`) + `@container` grids & hinge-safe foldable spacing (`@media (horizontal-viewport-segments: 2)`).

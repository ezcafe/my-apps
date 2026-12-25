# 05 — Review log

- **Result:** `clean`
- **Scope:** `app/globals.css`, `components/money-command-center.tsx`, `components/money-analytics-skeleton.tsx`, `components/money-command-center.test.ts`

## Adv

- **Result:** `clean`
- **CSS cascade & specificity (`app/globals.css`):**
  - `@media (color-gamut: p3)` and `@media (prefers-contrast: more)` use `:root[data-style="2036"], :root:not([data-style])` (specificity `0,2,0`) and `.dark` (`0,3,0`) placed after the base `2036` light/dark blocks, so overrides apply cleanly in both themes without leaking into other presets.
  - `@media (forced-colors: active)` sets `forced-color-adjust: auto` and maps `--background`, `--foreground`, `--surface`, `--muted-surface`, `--muted`, `--border`, `--accent`, `--accent-hover`, `--accent-foreground`, and `--ring` to CSS system colors (`Canvas`, `CanvasText`, `GrayText`, `Highlight`, `HighlightText`) for both light and `.dark`.
  - `@media (horizontal-viewport-segments: 2)` defines `.money-foldable-safe` outside `@layer utilities`, so `max-width: env(viewport-segment-width 0 0)` and `margin-inline-start: 0` cleanly override Tailwind's `max-w-4xl` and `mx-auto` on dual-screen foldables.
- **View Transitions (`components/money-command-center.tsx`):**
  - `handleSetCommand` compares `parseMoneyCommand(next, { accounts, categories }).mode !== intent.mode` and checks `!prefersReducedMotion()` before calling `withViewTransition`, preventing per-keystroke flicker and honoring reduced motion.
  - `viewTransitionName: "money-command-content"` wraps only the active mode content container, avoiding duplicate transition-name collisions in the DOM.
- **Keyboard shortcut listener (`components/money-command-center.tsx`):**
  - `window.addEventListener("keydown", ...)` checks `document.activeElement` (falling back to `e.target`) and exits early for `INPUT`, `TEXTAREA`, `SELECT`, and `isContentEditable` targets, preventing `/` or `Cmd/Ctrl+K` from hijacking typing inside inputs.
  - Only calls `e.preventDefault()` when `#money-command-input` exists and is an `HTMLInputElement`; listener is removed on unmount.

## Quality

- **Result:** `clean`
- **5-axis review:**
  - **Correctness:** Mode transitions, shortcut focus, coarse-pointer hit targets (`min-h-11`), and skeleton parity match `03-design.md` and `04-tasks.md`.
  - **Readability:** Changes are minimal, localized, and reuse existing helpers (`withViewTransition`, `prefersReducedMotion`, `parseMoneyCommand`).
  - **Architecture:** Follows `AGENTS.md` and `docs/DESIGN_GUIDE.md` — no hardcoded breakpoints (`p-3 sm:p-4` replaced by `@container` + `p-[clamp(0.75rem,2.5cqi,1.25rem)]`), semantic tokens only, concentric radii (`--radius-md` / `--radius-sm`), explicit `transition-[border-color,background-color,color]`, light/dark parity, and zero-CLS skeleton parity in `MoneyCommandCenterSkeleton`.
  - **Security:** No external input injection, no `.env` access, no unsafe DOM APIs.
  - **Performance:** View Transitions are gated to mode changes only; no extra dependencies or layout-thrashing listeners.
- **Verification note:** `pnpm test` (`1698` unit + `24` command-center tests), `typecheck`, and `lint` passed on this exact diff per `06-test-report.md` and `00-run.md` (`verify-pass` at gen 0).

# 01 — Idea: `/money` 2036 App & Device-Ready UI Review

- **Result:** `done`
- **Has UI (tentative):** `yes` (UI-only; no API / DB / auth / schema changes)
- **Selected direction:** Balanced mix of all three — visual & motion craft, multi-device/form-factor adaptation, and input ergonomics/shortcuts.

## Current State of `/money`

`/money` ([app/(shell)/money/(tabs)/page.tsx](file:///Users/ptquang86/ws/my-apps/app/(shell)/money/(tabs)/page.tsx)) renders `MoneyCommandCenter` ([components/money-command-center.tsx](file:///Users/ptquang86/ws/my-apps/components/money-command-center.tsx)) with `data-style="2036"` tokens ([app/globals.css](file:///Users/ptquang86/ws/my-apps/app/globals.css)):

- **What already works:** Centered command bar with natural-language quick-add, quick-jump chips (`Accounts`, `Categories`, `Transactions`, `Reports`, `Settings`), hairline summary strip, and chronological transaction stream. `app/globals.css` already includes `100dvh`, `env(safe-area-inset-*)`, `prefers-reduced-motion`, and View Transition rules for shell nav/tabs.
- **Gaps for "2036 apps & 2036 devices":**
  1. **Viewport-bound & fixed container:** `MoneyCommandCenter` uses a fixed `max-w-4xl` column with `sm:p-4` breakpoint padding instead of `@container` queries and fluid `cqi` / `clamp()` sizing that adapt seamlessly from watch/handheld/foldable panes to ultra-wide or spatial displays.
  2. **Input-modality blindness:** `<kbd>` shortcut badges (`a`, `c`, `t`, `r`, `s`) and top-of-page command input are identical on touch/foldable devices (`pointer: coarse`) and keyboard desktops (`pointer: fine`), with no thumb-zone dock or `/` / `⌘K` focus ergonomics.
  3. **Static mode transitions:** Switching between `Overview`, `Accounts`, `Categories`, `Transactions`, `Reports`, and `Settings` uses React `useTransition` without `withViewTransition` (`document.startViewTransition`) or `view-transition-name` anchors.
  4. **Accessibility & display-tech readiness:** No explicit `prefers-contrast: more` / `forced-colors` / wide-gamut `oklch` / foldable `viewport-segments` / container-driven multi-pane adaptations inside `/money`.

## Goal & Constraints

- **Goal:** Review and upgrade `/money` so it looks and feels like a clean, calm 2036 app and adapts natively across 2036 device form factors (handheld touch, foldables, desktop, ultra-wide/spatial, high-contrast/ambient displays).
- **Constraints:** UI-only (`Has API/DB/auth = no`), follow `docs/DESIGN_GUIDE.md` + `AGENTS.md` (semantic tokens, concentric `--radius-md`/`--radius-sm`, CSS-only microinteractions, no hardcoded breakpoints for content, mandatory skeleton parity in `MoneyCommandCenterSkeleton`, light/dark parity).

## Open Question for User

*(You can also reply **"just start"** to accept a balanced default covering visual polish, container-driven adaptive layouts, input-modality ergonomics, and native View Transitions.)*

**When you picture `/money` looking like a 2036 app and being ready for 2036 devices, what matters most to you right now?**
For example, are you thinking primarily of:
- **Visual & motion craft** (calmer ambient hierarchy, fluid typography/spacing, native View Transitions between command modes),
- **Multi-device & form-factor adaptation** (container-driven split panes on foldables/wide screens, thumb-reachable command bar on touch devices, hiding keyboard hints on touch-only screens, high-contrast/ambient display support), or
- **Interaction upgrades** (e.g., `⌘K`/`/` keyboard focus, voice-ready command input, or glanceable summary cards) — or a specific mix of these?

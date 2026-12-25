# 02 — Analysis: `/money` 2036 App & Device-Ready UI Review

- **Result:** `done`
- **Scope:** UI-only (`Has UI = yes`, `Has API / DB / auth/PII/schema = no`)
- **Priority:** Balanced mix of visual & motion craft, multi-device/form-factor adaptation, and input ergonomics/shortcuts.

## 1. Current State & Observed Gaps

| Area | Current Implementation | Gap for 2036 Apps & Devices |
|------|------------------------|-----------------------------|
| **Container & Layout** | [money-command-center.tsx](file:///Users/ptquang86/ws/my-apps/components/money-command-center.tsx#L606-L616) uses `max-w-4xl` with viewport-based `sm:p-4` padding. [money-analytics-skeleton.tsx](file:///Users/ptquang86/ws/my-apps/components/money-analytics-skeleton.tsx#L648-L676) mirrors `max-w-4xl` + `sm:p-4`. | Uses a `sm:` viewport breakpoint instead of `@container` (`cqi` / `clamp()`) fluid padding; does not adapt to foldable dual-pane (`horizontal-viewport-segments: 2`) or wide spatial containers. |
| **Input Modality & Shortcuts** | [money-command-center.tsx](file:///Users/ptquang86/ws/my-apps/components/money-command-center.tsx#L619-L679) renders `<kbd>` shortcut badges (`a`, `c`, `t`, `r`, `s`) unconditionally on all devices. Only `Escape` is handled inside `#money-command-input` (`handleCommandKeyDown`, lines 344–352). | No global `/` or `⌘K`/`Ctrl+K` shortcut to focus `#money-command-input` on keyboard devices; `<kbd>` hints create visual noise on touch-only screens (`pointer: coarse` + `hover: none`). |
| **Mode Transitions & Motion** | `handleSetCommand` ([money-command-center.tsx](file:///Users/ptquang86/ws/my-apps/components/money-command-center.tsx#L328-L336)) wraps `setCommandInput` in React `useTransition` only. Active mode sections use `fx-fade-in` without `withViewTransition` ([lib/microinteractions.ts](file:///Users/ptquang86/ws/my-apps/lib/microinteractions.ts#L2-L17)) or `view-transition-name`. | Switching between `home`, `accounts`, `categories`, `transactions`, `reports`, `settings`, and `add-transaction` does not trigger native View Transitions (`document.startViewTransition`) or morph the active chip/panel. |
| **Accessibility & Display Tech** | [app/globals.css](file:///Users/ptquang86/ws/my-apps/app/globals.css#L195-L350) defines `:root[data-style="2036"]` in sRGB hex with `prefers-reduced-motion` support (lines 469–487). | Missing `prefers-contrast: more`, `forced-colors: active` system-color fallbacks, and `@media (color-gamut: p3)` wide-gamut `oklch()` accent enhancement for 2036 OLED/P3 displays. |
| **Test Contract Constraints** | [money-command-center.test.ts](file:///Users/ptquang86/ws/my-apps/components/money-command-center.test.ts#L34-L108) asserts `max-w-4xl`, `rounded-[var(--radius-md)]`, `rounded-[var(--radius-sm)]`, 5 chip labels, `min-h-9`, `fx-press`, `fx-fade-in`, no `text-xs`, and no hex colors in TSX. | Any layout/skeleton updates must preserve these contract assertions (or update tests alongside intentional design changes) and maintain 100% skeleton parity in `MoneyCommandCenterSkeleton`. |

## 2. Primary Web Standards Grounding (MDN 2026)

1. **CSS Container Queries (`@container` / `cqi`)**: Size containment via `container-type: inline-size` decouples component layout and `clamp()` spacing from viewport breakpoints (`sm:`), matching `DESIGN_GUIDE.md` rule 4.
2. **Viewport Segments (`@media (horizontal-viewport-segments: 2)`)**: Detects dual-screen/foldable devices so content can span or split cleanly without crossing a physical hinge.
3. **Input Modality (`@media (pointer: coarse)` / `@media (any-hover: hover)`)**: Separates touch-first ergonomics (larger hit targets, hiding keyboard-only `<kbd>` badges when `pointer: coarse` and `hover: none`) from pointer/keyboard desktops.
4. **View Transitions API (`withViewTransition` + `view-transition-name`)**: Pairs `document.startViewTransition` with scoped `view-transition-name` anchors and `prefers-reduced-motion: reduce` overrides.
5. **Accessibility & Wide-Gamut Display (`prefers-contrast: more`, `forced-colors: active`, `@media (color-gamut: p3)` + `oklch()`)**: Ensures high-contrast legibility and P3 vibrancy without breaking sRGB fallbacks or semantic tokens.

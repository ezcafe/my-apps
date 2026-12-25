# Design

**Result:** done

## Option A — Improve the existing primitives and representative flows

Use a shared visual pattern where the rail and drawer can share shape, and preserve existing layouts where the controls have different jobs. For example, a small start-side marker identifies the current navigation link, an underline identifies a selected content tab, and a check identifies a checked filter mode. Use a visible outline for keyboard focus. Keep the page's typography and semantic tokens.

- **Pros** Applies to other routes that reuse the components and preserves their navigation and forms. The cues survive a loss of accent color, and neighboring controls stay quiet.
- **Cons** Needs verification in both Help and Categories because the shared tabs change. A later review can still uncover local patterns outside this first pass.

## Option B — Rebuild the common navigation and filter layouts together

Replace shell navigation, local tabs and filter controls with a single new treatment across feature routes. For example, redesign every picker and tab strip as prominent segmented controls with checkmarks.

- **Pros** Could make every selection group look similar.
- **Cons** Adds migration work across unrelated flows. Reuses the same visual language for several different actions and takes more space on phones.

## Recommendation

Use Option A. Maintain distinct current, selected, checked, expanded and focused states while repeating the underlying design rule: one persistent cue, a clear label, a separate focus outline, and enough space for the target. Use muted fills and currentColor borders where appropriate, with no layout shift when state changes. Preserve target size when a row wraps. Keep the filter count and applied labels.

- **Navigation** Reuse current route matchers. Mark the current item persistently in the shared rail and drawer, distinct from hover. Increase rail icon link targets to at least 44 × 44 CSS pixels. Preserve panel order and safe scrolling.
- **Tabs** Provide matching tab and panel IDs, selected state, one tab stop, movement with arrow keys, and independent visible focus. Preserve both real callers and nested Help groups. Keep the active underline and allow existing wrapping.
- **Ledger** Keep the existing disclosure and summary. Give the selected filter mode a clear shape cue and native keyboard behavior. At narrow width allow wrapping while maintaining useful target spacing. Update the corresponding skeleton if changed controls alter reserved geometry.
- **Spacing** In Priority 1 fix crowding in affected controls and allow a constrained heading to reveal its full label while keeping action placement clear. Preserve typography, tokens, and existing radii. Confirm changed heading geometry against loading chrome.
- **Verification** Inspect Quiet and 2036 in light and dark at 320 and 390 widths, short phone landscape, and a wide window. Test current versus hover, selection versus focus, a populated filter state when available, and loading stability. Use a visionOS browser or simulator if present and record its result separately.

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [WAI Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) · [Apple spatial Safari guidance](https://developer.apple.com/videos/play/wwdc2023/10279/)

## Proposed Has

UI yes, API no, DB no, auth/PII/schema no.

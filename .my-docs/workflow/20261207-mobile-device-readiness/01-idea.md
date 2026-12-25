# Minimalist UI for mobile and AR devices

**Result:** pending  
**Has UI (tentative):** yes

## Goal

Review the shared shell and representative flows across the app, starting with navigation and Money. Give pages generous breathing room, a clear type hierarchy, and fewer competing surfaces. On a phone, keep the primary task reachable. For example, a person should be able to fill in a Quick Add transaction with the on-screen keyboard open and reach Save in either theme.

## What readiness means

- **Layout** gives related content consistent spacing and allows more breathing room on larger windows. It reflows at 320 CSS pixels, on typical phones in portrait and landscape, and in narrow or wide desktop and tablet windows. The page should avoid sideways scrolling while data tables can keep necessary scrolling within their own container. [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow)
- **Interaction** supports touch and keyboard, keeps focused fields and actions visible, and follows the repository's 44 × 44 CSS pixel hit-area rule for icon-only controls. Confirm both themes and check loading skeletons against the populated layouts. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- **Spatial browsers** support the same core flows in resizable windows on AR headsets. Keep controls readable at a glance, give targets room for gaze-and-pinch selection, and make essential actions available through standard activation and keyboard focus. Verify window resizing and input behavior on a headset or simulator where available. Record emulation and on-device findings separately. [Apple guidance for spatial Safari](https://developer.apple.com/videos/play/wwdc2023/10279/) · [W3C pointer gestures](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures)
- **2036 appearance preset** is already available in the app. Verify the existing 2036 and Quiet presets in both themes where changes affect shared styles. The Money 2036 browser spec already uses 320, 390, and 1280 CSS pixel widths.
- **Calendar year 2036** is a separate behavior check for apps that display future dates. Include that check if the request refers to using or entering dates in 2036.

## Scope and evidence

Start with shared navigation and the highest-impact phone flows. Review other sections for recurring issues before deciding which shared changes cover them. Keep the current design system, existing product behavior, and API and data contracts. Use representative populated states where possible. The previous Money review covered 390 and 1440 CSS pixels in Chromium and could only verify the app through its bootstrap error state.

Recommend spatial browser support as the first release target. An immersive feature, such as placing a report in the user's room, would have its own interaction model and headset test plan. [Apple's WebXR guidance](https://developer.apple.com/videos/play/wwdc2024/10066/)

## Active state

Make the current page, selected tab, and applied filters easy to identify at a glance. Keep inactive siblings quiet and use a shape cue, such as an underline or checkmark, where a color change alone carries the state. Keep keyboard focus visible and distinct. Expose the corresponding current, selected, or pressed state to assistive technology. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [WAI-ARIA tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)

## Starting scope

Begin with shared navigation and representative Money flows.

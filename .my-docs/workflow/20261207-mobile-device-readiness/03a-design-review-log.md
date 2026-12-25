**Result:** clean

## Review

- **Navigation.** Keep one persistent shape cue per current item. The same muted fill is used for hovering an inactive drawer row today, so the test should compare current and hover at the same time. Keep the marker within the target and reserve its geometry across states. Measure the rail's clickable bounds and verify adjacent targets do not overlap.
- **Tabs.** Help has nested groups and Categories has a panel that swaps its content. Use separately named tablists and stable, unique tab and panel IDs. Keep panel hosts available for valid `aria-controls` references, while inactive content can stay unmounted. Scope arrow handling and focus to the current group. Check Left and Right wrapping, visible focus, and the selected tab reaching its panel.
- **Ledger.** A visible checked cue and native radio behavior preserve the current filter model. Keep controls grouped and labeled, including when their rows wrap. Exercise a change at narrow width and confirm the applied-filter summary remains in sync.
- **Layout and evidence.** Check heading and action geometry against the actual loading fallback at narrow width. Public Help can cover shared controls. Authenticated Money coverage needs the existing Pocket ID storage-state fixture. Use browser evidence for reflow and record a headset or simulator result only if available.

No major or critical design issues remain open. The scope changes presentation and interaction only, so API and database reviews are not required.

[WAI Tabs Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) · [Apple spatial Safari guidance](https://developer.apple.com/videos/play/wwdc2023/10279/)

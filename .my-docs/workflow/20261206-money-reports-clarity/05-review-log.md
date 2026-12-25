Result: clean

# Money UI code review

## Adversarial

Result: clean

- Reports now describes averaging matching transactions by month and explicitly includes partial months.
- Distribution, flow, monthly, and budget requests each have a local error and retry state. Successful cards and actuals stay visible when a breakdown fails.
- Pagination starts at page one on a changed effective query or workspace. Local search keeps the page controls available.
- ZIP preview and result now share the readable section labels.

## Quality

Result: clean

- The changes preserve existing queries and access checks. They add no new endpoints or transfers.
- The Reports retry panel uses the shared alert and button. The preview uses the same label mapping as the terminal result.
- Reviewed the revised diff and confirmed a clean diff check. The fix report records 46 passing focused tests, typecheck, and changed-file lint. The browser checks remain with the test stage.

[W3C status message guidance](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)

# Design

**Result:** done

## Option A — Derive a palette slot from the category ID

Compute a stable integer from every character in the ID. Pass the unsigned result to `colorByIndex(resolved, index, style)`. For example, the same ID resolves to the same slot when its row moves from second to first.

- **Pros** Stable through filtering, sorting, and renaming. Uses the existing theme palettes and needs no storage.
- **Cons** Categories can share a color. A future change in palette length may remap slots.

## Option B — Store a palette key on the category

Save a value such as `colorKey: "teal"` and resolve it in the current theme.

- **Pros** Can hold an explicit choice across devices and users.
- **Cons** Calls for schema and API changes, a default for existing categories, and controls for changing a choice. The user requested derived colors.

## Recommendation

Use Option A. Extend the theme palette module with `colorByKey(resolved, key, style)` and call it with `cat.id` in the Categories widget. Multiply a running 32-bit hash by 31 with `Math.imul`, then add the next UTF-16 code unit. Convert to unsigned once before calling `colorByIndex`. No new dependencies are needed. [ECMAScript Math.imul](https://tc39.es/ecma262/2026/multipage/numbers-and-dates.html#sec-math.imul)

Keep the dot size, placement, and accessibility treatment. In the category loading branch, keep existing row padding and add a neutral circular placeholder before the label. Line up the amount and chevron placeholders with the live row. The default command-center route skeleton continues to represent the transaction view.

Exercise the actual widget by checking the same computed dot color before and after search in each theme. [Playwright toHaveCSS](https://playwright.dev/docs/api/class-locatorassertions#locator-assertions-to-have-css)

## Proposed Has

UI yes. API no. DB no. Auth, PII, or schema no.

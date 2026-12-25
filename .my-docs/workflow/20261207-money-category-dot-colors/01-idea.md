# Stable Money category dots

- **Work size** Small UI change
- **Has UI (tentative)** yes

## Goal

The circle next to a category name keeps the same color when a search or filter moves the category to a different row. The widget derives a palette slot from the category ID on the client. Light and dark mode each use the active theme's shade.

## Scope

Apply the change to the Money Categories widget. The existing palette has a finite set of colors, so distinct categories may share a color. Custom color selection and storage are outside the request.

## Confirmation

The user replied “implement it” after the recommendation to derive the color from the category ID and use the theme palette.

## Reference

- [ECMAScript integer multiplication](https://tc39.es/ecma262/2025/multipage/numbers-and-dates.html#sec-math.imul)

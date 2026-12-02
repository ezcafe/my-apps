import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chartExpenseHotPastel,
  chartPaletteFor,
  colorByIndex,
} from "@/lib/theme-chart-palette";

const HEX_RE = /^#[0-9a-f]{6}$/i;

describe("theme-chart-palette", () => {
  it("returns 8 valid hex colors for 2036 light and dark", () => {
    for (const mode of ["light", "dark"] as const) {
      const palette = chartPaletteFor("2036", mode);
      assert.equal(palette.length, 8);
      for (const hex of palette) {
        assert.match(hex, HEX_RE);
      }
    }
  });

  it("returns 8 valid hex colors for quiet light and dark", () => {
    for (const mode of ["light", "dark"] as const) {
      const palette = chartPaletteFor("quiet", mode);
      assert.equal(palette.length, 8);
      for (const hex of palette) {
        assert.match(hex, HEX_RE);
      }
    }
  });

  it("colorByIndex wraps cleanly for 2036", () => {
    const palette = chartPaletteFor("2036", "dark");
    assert.equal(colorByIndex("dark", 0, "2036"), palette[0]);
    assert.equal(colorByIndex("dark", 9, "2036"), palette[1]);
  });

  it("chartExpenseHotPastel returns valid hex for 2036", () => {
    assert.match(chartExpenseHotPastel("2036", "light"), HEX_RE);
    assert.match(chartExpenseHotPastel("2036", "dark"), HEX_RE);
  });
});

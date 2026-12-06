import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const css = readFileSync("app/globals.css", "utf8");
const quietLight = css.slice(
  css.indexOf(':root[data-style="quiet"] {'),
  css.indexOf(':root[data-style="quiet"].dark'),
);

function luminance(hex: string): number {
  const weights = [0.2126, 0.7152, 0.0722];
  return weights.reduce((total, weight, index) => {
    const channel = parseInt(hex.slice(index * 2, index * 2 + 2), 16) / 255;
    return total + weight * (channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4);
  }, 0);
}

function token(name: string): number {
  const hex = quietLight.match(new RegExp(`--${name}: #([0-9a-f]{6})`))?.[1];
  assert.ok(hex, `Missing color token ${name}`);
  return luminance(hex);
}

test("Money light theme text colors meet WCAG AA contrast", () => {
  for (const [foreground, background] of [
    ["accent-foreground", "accent"],
    ["accent-foreground", "accent-hover"],
    ["accent", "background"],
    ["signal-surplus", "surface"],
  ]) {
    const values = [token(foreground), token(background)];
    const contrast = (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
    assert.ok(contrast >= 4.5, `${foreground} on ${background} has ${contrast.toFixed(2)}:1 contrast`);
  }
});

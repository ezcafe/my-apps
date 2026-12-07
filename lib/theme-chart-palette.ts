import type { StylePreset } from "@/components/theme-provider";

/** Chart series colors — mirror CSS `--chart-0` … `--chart-7` in app/globals.css */

export const CHART_PALETTE_QUIET_LIGHT = [
  "#0d9488", // teal
  "#0f766e", // teal dark
  "#f59e0b", // amber
  "#059669", // emerald
  "#737373", // gray
  "#dc2626", // red
  "#a0a0a0", // light gray
  "#2d2d2d", // near black
] as const;

export const CHART_PALETTE_QUIET_DARK = [
  "#2dd4bf", // teal
  "#5eead4", // teal light
  "#fbbf24", // amber
  "#34d399", // emerald
  "#a0a0a0", // gray
  "#f87171", // red
  "#737373", // muted gray
  "#e5e5e5", // near white
] as const;

export const CHART_PALETTE_2036_LIGHT = [
  "#0d9488", // teal
  "#059669", // emerald surplus
  "#d97706", // amber warn
  "#0284c7", // sky
  "#64748b", // slate
  "#dc2626", // debt red
  "#94a3b8", // muted slate
  "#18181b", // zinc ink
] as const;

export const CHART_PALETTE_2036_DARK = [
  "#2dd4bf", // teal
  "#34d399", // emerald surplus
  "#fbbf24", // amber warn
  "#38bdf8", // sky
  "#94a3b8", // slate
  "#f87171", // debt red
  "#64748b", // muted slate
  "#e4e4e7", // zinc light
] as const;

/** @deprecated Use CHART_PALETTE_QUIET_* — kept for gradual migration */
export const CHART_PALETTE_APPLE_LIGHT = CHART_PALETTE_QUIET_LIGHT;
export const CHART_PALETTE_APPLE_DARK = CHART_PALETTE_QUIET_DARK;

/** @deprecated Use chartPaletteFor — kept for gradual migration */
export const CHART_PALETTE_LIGHT = CHART_PALETTE_QUIET_LIGHT;
export const CHART_PALETTE_DARK = CHART_PALETTE_QUIET_DARK;

const CACHE: Record<StylePreset, { light: readonly string[]; dark: readonly string[] }> = {
  "2036": {
    light: [...CHART_PALETTE_2036_LIGHT],
    dark: [...CHART_PALETTE_2036_DARK],
  },
  quiet: {
    light: [...CHART_PALETTE_QUIET_LIGHT],
    dark: [...CHART_PALETTE_QUIET_DARK],
  },
};

export function chartPaletteFor(style: StylePreset, resolved: "light" | "dark"): readonly string[] {
  return (CACHE[style] ?? CACHE["2036"])[resolved];
}

/** @deprecated Use chartPaletteFor(style, resolved) */
export function chartPaletteForMode(resolved: "light" | "dark") {
  return chartPaletteFor("2036", resolved);
}

export function colorByIndex(
  resolved: "light" | "dark",
  index: number,
  style: StylePreset = "2036",
): string {
  const pal = chartPaletteFor(style, resolved);
  return pal[index % pal.length] ?? pal[0];
}

export function colorByKey(
  resolved: "light" | "dark",
  key: string,
  style: StylePreset = "2036",
): string {
  let hash = 0;
  for (let index = 0; index < key.length; index++) {
    hash = Math.imul(hash, 31) + key.charCodeAt(index);
  }
  return colorByIndex(resolved, hash >>> 0, style);
}

/** Expense-series red (e.g. cumulative flow). */
const EXPENSE_HOT_PASTEL: Record<
  StylePreset,
  { light: string; dark: string }
> = {
  "2036": { light: "#dc2626", dark: "#f87171" },
  quiet: { light: "#dc2626", dark: "#f87171" },
};

export function chartExpenseHotPastel(
  style: StylePreset,
  resolved: "light" | "dark",
): string {
  return EXPENSE_HOT_PASTEL[style][resolved];
}

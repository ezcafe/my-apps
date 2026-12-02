import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  resolveStylePreference,
  resolveThemePreference,
  STYLE_STORAGE_KEY,
  themeInitInlineScript,
} from "@/lib/theme-init-script";

function runInlineScript(opts: {
  storedTheme?: string | null;
  storedStyle?: string | null;
  prefersDark?: boolean;
}) {
  const dataset: Record<string, string> = {};
  const classes = new Set<string>();
  const storage = new Map<string, string>();
  if (opts.storedTheme != null) storage.set("workspace_theme", opts.storedTheme);
  if (opts.storedStyle != null) storage.set("workspace_style", opts.storedStyle);

  const mockDocument = {
    documentElement: {
      dataset,
      classList: {
        toggle(name: string, force?: boolean) {
          if (force) classes.add(name);
          else classes.delete(name);
        },
      },
    },
  };
  const mockLocalStorage = {
    getItem(k: string) {
      return storage.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      storage.set(k, v);
    },
    removeItem(k: string) {
      storage.delete(k);
    },
  };
  const mockWindow = {
    matchMedia() {
      return { matches: Boolean(opts.prefersDark) };
    },
  };

  const fn = new Function(
    "document",
    "localStorage",
    "window",
    themeInitInlineScript(),
  );
  fn(mockDocument, mockLocalStorage, mockWindow);
  return { dataset, classes };
}

describe("theme-init-script", () => {
  it("exports STYLE_STORAGE_KEY as workspace_style", () => {
    assert.equal(STYLE_STORAGE_KEY, "workspace_style");
  });

  it("resolveStylePreference defaults to 2036 and honors quiet", () => {
    assert.equal(resolveStylePreference(null), "2036");
    assert.equal(resolveStylePreference(undefined), "2036");
    assert.equal(resolveStylePreference("unknown"), "2036");
    assert.equal(resolveStylePreference("2036"), "2036");
    assert.equal(resolveStylePreference("quiet"), "quiet");
  });

  it("resolveThemePreference resolves light, dark, and system", () => {
    assert.equal(resolveThemePreference("light", true), "light");
    assert.equal(resolveThemePreference("dark", false), "dark");
    assert.equal(resolveThemePreference("system", true), "dark");
    assert.equal(resolveThemePreference("system", false), "light");
  });

  it("themeInitInlineScript defaults dataset.style to 2036 and honors stored quiet", () => {
    const def = runInlineScript({ prefersDark: true });
    assert.equal(def.dataset.style, "2036");
    assert.equal(def.classes.has("dark"), true);

    const quiet = runInlineScript({ storedStyle: "quiet", storedTheme: "light" });
    assert.equal(quiet.dataset.style, "quiet");
    assert.equal(quiet.classes.has("dark"), false);
  });
});

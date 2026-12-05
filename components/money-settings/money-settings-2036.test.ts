import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const workspaceSettingsSrc = readFileSync(
  resolve("components/money-workspace-settings.tsx"),
  "utf8",
);
const wizardSrc = readFileSync(
  resolve("components/money-settings/money-csv-import-wizard.tsx"),
  "utf8",
);
const wizardSkeletonSrc = readFileSync(
  resolve("components/money-csv-import-wizard-skeleton.tsx"),
  "utf8",
);
const fallbackSrc = readFileSync(
  resolve("components/money-tab-content-fallback.tsx"),
  "utf8",
);
const settingsSectionSrc = readFileSync(
  resolve("components/settings/settings-section.tsx"),
  "utf8",
);

const ENTITY_FILES = [
  "components/money-settings/money-settings-accounts.tsx",
  "components/money-settings/money-settings-budgets.tsx",
  "components/money-settings/money-settings-categories.tsx",
  "components/money-settings/money-settings-named-entity.tsx",
  "components/money-settings/money-settings-recurrence.tsx",
  "components/money-settings/money-settings-rules.tsx",
] as const;

describe("MoneyWorkspaceSettings 2036 unification", () => {
  it("removes style === 2036 gate on Autonomous Rules & Preferences", () => {
    assert.doesNotMatch(workspaceSettingsSrc, /style === "2036"/);
    assert.match(workspaceSettingsSrc, /Autonomous Rules & Preferences/);
  });

  it("uses minimum text-sm (no text-xs)", () => {
    assert.doesNotMatch(workspaceSettingsSrc, /\btext-xs\b/);
  });

  it("SettingsSection uses fluid clamp typography without hardcoded sm: breakpoints", () => {
    assert.doesNotMatch(settingsSectionSrc, /\bsm:text-/);
    assert.match(settingsSectionSrc, /text-\[clamp\(/);
  });
});

describe("Money settings entity sub-pages 2036 hairline sheet", () => {
  for (const file of ENTITY_FILES) {
    const src = readFileSync(resolve(file), "utf8");
    it(`${file} uses max-w-3xl and hairline sheet list`, () => {
      assert.match(src, /max-w-3xl/);
      assert.match(
        src,
        /divide-y divide-border rounded-\[var\(--radius-md\)\] border border-border bg-surface/,
      );
      assert.doesNotMatch(
        src,
        /divide-y divide-border rounded-\[var\(--radius-sm\)\] bg-background/,
      );
      assert.match(src, /@container\b/);
      assert.match(src, /money-foldable-safe/);
      assert.match(src, /p-\[clamp\(0\.75rem,2\.5cqi,1\.25rem\)\]/);
      assert.match(src, /fx-fade-in/);
      assert.match(src, /px-4 py-3/);
    });
  }
});

describe("MoneyCsvImportWizard & skeletons 2036 hairline sheet", () => {
  it("uses max-w-3xl, removes shadow-[var(--shadow-sm)], and avoids Card in summary", () => {
    assert.match(wizardSrc, /max-w-3xl/);
    assert.match(wizardSrc, /@container\b/);
    assert.match(wizardSrc, /money-foldable-safe/);
    assert.match(wizardSrc, /p-\[clamp\(0\.75rem,2\.5cqi,1\.25rem\)\]/);
    assert.match(wizardSrc, /fx-fade-in/);
    assert.doesNotMatch(wizardSrc, /shadow-\[var\(--shadow-sm\)\]/);
    assert.doesNotMatch(wizardSrc, /<Card\b/);
    assert.match(wizardSrc, /<Table\b/);
  });

  it("MoneyCsvImportWizardSkeleton uses max-w-3xl and removes shadow-[var(--shadow-sm)]", () => {
    assert.match(wizardSkeletonSrc, /max-w-3xl/);
    assert.match(wizardSkeletonSrc, /@container\b/);
    assert.match(wizardSkeletonSrc, /money-foldable-safe/);
    assert.match(wizardSkeletonSrc, /p-\[clamp\(0\.75rem,2\.5cqi,1\.25rem\)\]/);
    assert.doesNotMatch(wizardSkeletonSrc, /shadow-\[var\(--shadow-sm\)\]/);
  });

  it("MoneyTabContentFallback uses max-w-3xl and hairline sheet surface", () => {
    assert.match(fallbackSrc, /max-w-3xl/);
    assert.match(fallbackSrc, /@container\b/);
    assert.match(fallbackSrc, /money-foldable-safe/);
    assert.match(fallbackSrc, /p-\[clamp\(0\.75rem,2\.5cqi,1\.25rem\)\]/);
    assert.match(
      fallbackSrc,
      /rounded-\[var\(--radius-md\)\] border border-border bg-surface/,
    );
  });
});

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
    });
  }
});

describe("MoneyCsvImportWizard & skeletons 2036 hairline sheet", () => {
  it("uses max-w-3xl, removes shadow-[var(--shadow-sm)], and avoids Card in summary", () => {
    assert.match(wizardSrc, /max-w-3xl/);
    assert.doesNotMatch(wizardSrc, /shadow-\[var\(--shadow-sm\)\]/);
    assert.doesNotMatch(wizardSrc, /<Card\b/);
    assert.match(wizardSrc, /<Table\b/);
  });

  it("MoneyCsvImportWizardSkeleton uses max-w-3xl and removes shadow-[var(--shadow-sm)]", () => {
    assert.match(wizardSkeletonSrc, /max-w-3xl/);
    assert.doesNotMatch(wizardSkeletonSrc, /shadow-\[var\(--shadow-sm\)\]/);
  });

  it("MoneyTabContentFallback uses max-w-3xl and hairline sheet surface", () => {
    assert.match(fallbackSrc, /max-w-3xl/);
    assert.match(
      fallbackSrc,
      /rounded-\[var\(--radius-md\)\] border border-border bg-surface/,
    );
  });
});

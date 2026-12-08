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
    it(`${file} uses a hairline sheet list`, () => {
      assert.match(
        src,
        /MONEY_RECORD_SURFACE.*MONEY_RECORD_LIST/,
      );
      assert.doesNotMatch(
        src,
        /divide-y divide-border rounded-\[var\(--radius-sm\)\] bg-background/,
      );
      assert.match(src, /fx-fade-in/);
      assert.match(src, /MONEY_RECORD_ROW/);
      assert.match(src, /<SettingsSection variant="money"/);
    });
  }
});

describe("MoneyCsvImportWizard & skeletons 2036 hairline sheet", () => {
  it("removes shadow-[var(--shadow-sm)], and avoids Card in summary", () => {
    assert.match(wizardSrc, /fx-fade-in/);
    assert.doesNotMatch(wizardSrc, /shadow-\[var\(--shadow-sm\)\]/);
    assert.doesNotMatch(wizardSrc, /<Card\b/);
    assert.match(wizardSrc, /<MoneyRecordTable\b/);
  });

  it("MoneyCsvImportWizardSkeleton removes shadow-[var(--shadow-sm)]", () => {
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

describe("Money settings and imports follow the dashboard content layout", () => {
  it("uses a centered, foldable-safe container on the dashboard measure", () => {
    const layout = readFileSync(resolve("lib/money-content-layout.ts"), "utf8");
    assert.match(layout, /money-foldable-safe @container mx-auto w-full min-w-0 max-w-4xl/);
  });

  for (const file of [
    ...ENTITY_FILES,
    "components/money-settings/money-csv-import-wizard.tsx",
    "components/money-csv-import-wizard-skeleton.tsx",
    "app/(shell)/money/import/all/page.tsx",
    "app/(shell)/money/import/all/loading.tsx",
    "components/money-settings/money-settings-page-skeleton.tsx",
  ]) {
    it(`${file} uses the shared Money content width and spacing`, () => {
      assert.match(readFileSync(resolve(file), "utf8"), /MONEY_(?:FLAT_)?CONTENT_PAGE/);
    });
  }
});

describe("Money settings route fallbacks follow each initial page layout", () => {
  const fallbacks = {
    accounts: "MoneyAccountsSkeleton",
    budgets: "MoneyBudgetsSkeleton",
    categories: "MoneyCategoriesSkeleton",
    merchants: "MoneyNamedEntitySkeleton",
    recurrence: "MoneyRecurrenceSkeleton",
    rules: "MoneyRulesSkeleton",
    tags: "MoneyNamedEntitySkeleton",
  };

  for (const [route, skeleton] of Object.entries(fallbacks)) {
    it(`${route} uses ${skeleton} as its fallback`, () => {
      const fallback = readFileSync(
        resolve(`app/(shell)/money/(tabs)/settings/${route}/loading.tsx`),
        "utf8",
      );
      assert.match(fallback, new RegExp(`export default ${skeleton}\\b`));
    });
  }
});

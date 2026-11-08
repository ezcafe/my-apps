import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const source = readFileSync(
  join(process.cwd(), "components/money-section-tabs.tsx"),
  "utf8",
);

describe("MoneyAppMenu grouped drawer (source contract)", () => {
  it("renders groups via appSectionItemsByGroup and APP_NAV_GROUP_LABELS", () => {
    assert.match(source, /appSectionItemsByGroup/);
    assert.match(source, /APP_NAV_GROUP_LABELS/);
    assert.match(source, /Other apps/);
  });

  it("keeps current-app panel without app title heading when grouped", () => {
    assert.match(source, /showAppHeading=\{false\}/);
    assert.match(
      source,
      /showAppHeading\s*=\s*false/,
    );
  });
});

describe("MoneySectionTabs header actions compose (settle-gen 2)", () => {
  const tabsFn = source.slice(source.indexOf("export function MoneySectionTabs"));

  it("reads useAppHeaderActions and keeps CTA when actions are set", () => {
    assert.match(source, /useAppHeaderActions/);
    assert.match(tabsFn, /useAppHeaderActions\(\)/);
    // Money compose ≠ loans prefer-actions-over-CTA merge.
    assert.doesNotMatch(tabsFn, /mergeMoneyFamilyHeadingViewModel/);
  });

  it("renders CTA then header actions in the PageHeading actions row", () => {
    const composeIdx = tabsFn.indexOf("const actions");
    assert.ok(composeIdx >= 0, "actions compose block present");
    const compose = tabsFn.slice(composeIdx, tabsFn.indexOf("return ("));
    assert.match(compose, /cta\s*\|\|\s*headerActions/);
    const ctaIdx = compose.search(/cta\s*\?\s*\(/);
    const actionsIdx = compose.search(/\{headerActions\}/);
    assert.ok(ctaIdx >= 0, "CTA branch present in actions");
    assert.ok(actionsIdx > ctaIdx, "headerActions after CTA in markup");
    assert.match(tabsFn, /actions=\{actions\}/);
  });
});

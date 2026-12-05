import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { moneySectionPrimaryCta } from "@/lib/money-section-primary-cta";

describe("moneySectionPrimaryCta", () => {
  it("returns null on /money command hub and section CTAs on sub-ledger routes", () => {
    assert.equal(moneySectionPrimaryCta("/money"), null);
    assert.deepEqual(moneySectionPrimaryCta("/money/spending"), {
      href: "/money?view=quick-add",
      label: "Add transaction",
    });
    assert.equal(moneySectionPrimaryCta("/money/bills")?.label, "Add bill expense");
    assert.equal(moneySectionPrimaryCta("/money/savings")?.label, "Record a transfer");
  });

  it("returns null on create forms", () => {
    assert.equal(moneySectionPrimaryCta("/money/new"), null);
  });

  it("defaults Add transaction on money settings hub; none on insights or import", () => {
    assert.equal(moneySectionPrimaryCta("/money/insights"), null);
    assert.equal(moneySectionPrimaryCta("/money/import"), null);
    assert.deepEqual(moneySectionPrimaryCta("/money/settings"), {
      href: "/money?view=quick-add",
      label: "Add transaction",
    });
  });

  it("returns null on money settings children", () => {
    assert.equal(moneySectionPrimaryCta("/money/settings/accounts"), null);
    assert.equal(moneySectionPrimaryCta("/money/settings/categories"), null);
  });
});

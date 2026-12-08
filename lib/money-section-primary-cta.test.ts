import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { moneySectionPrimaryCta } from "@/lib/money-section-primary-cta";

describe("moneySectionPrimaryCta", () => {
  it("uses the visible Add action on the Spending statement and section CTAs on sub-ledger routes", () => {
    assert.deepEqual(moneySectionPrimaryCta("/money"), { href: "/money/new", label: "Add transaction" });
    assert.deepEqual(moneySectionPrimaryCta("/money/spending"), {
      href: "/money/new",
      label: "Add transaction",
    });
    assert.equal(moneySectionPrimaryCta("/money/bills")?.label, "Add bill expense");
    assert.equal(moneySectionPrimaryCta("/money/savings")?.label, "Record a transfer");
  });

  it("returns null on create forms", () => {
    assert.equal(moneySectionPrimaryCta("/money/new"), null);
  });

  it("hides Add transaction on Money settings, insights and import", () => {
    assert.equal(moneySectionPrimaryCta("/money/insights"), null);
    assert.equal(moneySectionPrimaryCta("/money/import"), null);
    assert.equal(moneySectionPrimaryCta("/money/settings"), null);
  });

  it("returns null on money settings children", () => {
    assert.equal(moneySectionPrimaryCta("/money/settings/accounts"), null);
    assert.equal(moneySectionPrimaryCta("/money/settings/categories"), null);
  });
});

it("links Money entity actions directly to their create forms", () => {
  assert.deepEqual(moneySectionPrimaryCta("/money/accounts"), { href: "/money/settings/accounts#add-account", label: "Add account" });
  assert.deepEqual(moneySectionPrimaryCta("/money/categories"), { href: "/money/settings/categories#add-category", label: "Add category" });
});

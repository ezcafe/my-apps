import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveMoneyAppHeader } from "@/lib/money-app-header";

describe("resolveMoneyAppHeader", () => {
  it("resolves list / capture section titles and CTAs without breadcrumbs", () => {
    assert.deepEqual(resolveMoneyAppHeader("/money"), {
      title: "Spending",
      breadcrumbs: [],
      cta: { href: "/money/new", label: "Add transaction" },
    });
    assert.equal(resolveMoneyAppHeader("/money", "reports").title, "Reports");
    assert.equal(resolveMoneyAppHeader("/money", "quick-add").title, "Add transaction");
    assert.equal(resolveMoneyAppHeader("/money", "quick-add").cta, null);
  });

  it("uses the named widget heading for Accounts and Categories routes", () => {
    assert.equal(resolveMoneyAppHeader("/money", "accounts").title, "Accounts");
    assert.equal(resolveMoneyAppHeader("/money", "categories").title, "Categories");
  });

  it("uses subsection title + Settings crumbs on money settings children", () => {
    assert.deepEqual(resolveMoneyAppHeader("/money/settings/accounts"), {
      title: "Accounts",
      breadcrumbs: [
        { label: "Settings", href: "/money/settings" },
        { label: "Accounts" },
      ],
      cta: null,
    });
    assert.equal(
      resolveMoneyAppHeader("/money/settings/categories").title,
      "Categories",
    );
  });

  it("keeps Money settings hub title without crumbs", () => {
    assert.deepEqual(resolveMoneyAppHeader("/money", "settings"), {
      title: "Money settings",
      breadcrumbs: [],
      cta: null,
    });
  });

  it("keeps the Transactions widget heading during inline edit", () => {
    const header = resolveMoneyAppHeader("/money", "transactions");
    assert.equal(header.title, "Transactions");
    assert.equal(header.cta, null);
    assert.deepEqual(header.breadcrumbs, []);
  });
});

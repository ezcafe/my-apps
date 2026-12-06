import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { moneyFullEditHistoryUrl, moneyHomeUrl, moneyTransactionEditUrl, parseMoneyHomeView, resolveMoneyEditReturn } from "@/lib/money-home-url";

describe("Money widget URLs", () => {
  it("recognizes direct Accounts and Categories links", () => {
    assert.equal(parseMoneyHomeView("accounts"), "accounts");
    assert.equal(parseMoneyHomeView("categories"), "categories");
  });

  it("clears a deleted edit target without losing filters or the hash", () => {
    const current = new URL("https://example.test/money?view=transactions&kind=income&kind=expense&edit=deleted#ledger");
    assert.equal(
      moneyFullEditHistoryUrl(current, null),
      "/money?view=transactions&kind=income&kind=expense#ledger",
    );
    assert.equal(current.searchParams.get("edit"), "deleted");
  });

  it("keeps repeated report filters while preserving the intended view", () => {
    const url = new URL(moneyHomeUrl("reports", {
      view: "invalid",
      kinds: ["income", "expense"],
      from: "2026-12-01",
    }), "https://example.test");
    assert.equal(url.pathname, "/money");
    assert.equal(url.searchParams.get("view"), "reports");
    assert.deepEqual(url.searchParams.getAll("kinds"), ["income", "expense"]);
    assert.equal(url.searchParams.get("from"), "2026-12-01");
    assert.equal(parseMoneyHomeView("unsupported"), undefined);
  });

  it("preserves the edit ID and safe return destination", () => {
    assert.equal(moneyTransactionEditUrl("row+1", "/money/bills"), "/money?view=transactions&edit=row%2B1&returnTo=%2Fmoney%2Fbills");
    assert.equal(resolveMoneyEditReturn("/money/bills"), "/money/bills");
    assert.equal(resolveMoneyEditReturn("/money/analytics"), "/money?view=reports");
    assert.equal(resolveMoneyEditReturn("//example.test"), "/money?view=transactions");
  });

  it("keeps native edit history inside the dedicated Transactions URL", () => {
    const origin = "https://example.test";
    for (const path of ["/money", "/money?view=reports", "/money/bills?view=transactions", "/money/savings"]) {
      assert.equal(moneyFullEditHistoryUrl(new URL(path, origin), "row+1"), undefined);
    }
    assert.equal(
      moneyFullEditHistoryUrl(new URL("/money?view=transactions&kind=income&kind=expense&edit=old#ledger", origin), "row+1"),
      "/money?view=transactions&kind=income&kind=expense&edit=row%2B1#ledger",
    );
  });
});

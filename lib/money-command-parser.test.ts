import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseMoneyCommand } from "@/lib/money-command-parser";

const ACCOUNTS = [
  { id: "acc-checking", name: "Checking" },
  { id: "acc-visa", name: "Chase Visa" },
  { id: "acc-tcb", name: "Techcombank" },
  { id: "acc-tien-mat", name: "Tiền mặt" },
];

const CATEGORIES = [
  { id: "cat-food", name: "Food & Dining" },
  { id: "cat-an-uong", name: "Ăn uống" },
  { id: "cat-salary", name: "Salary" },
  { id: "cat-transport", name: "Transport" },
];

const CTX = { accounts: ACCOUNTS, categories: CATEGORIES };

describe("parseMoneyCommand", () => {
  it("parses empty or whitespace input as home", () => {
    assert.deepEqual(parseMoneyCommand("", CTX), { mode: "home" });
    assert.deepEqual(parseMoneyCommand("   \t\n ", CTX), { mode: "home" });
  });

  it("parses a / account / accounts as accounts mode", () => {
    assert.deepEqual(parseMoneyCommand("a", CTX), { mode: "accounts" });
    assert.deepEqual(parseMoneyCommand("A", CTX), { mode: "accounts" });
    assert.deepEqual(parseMoneyCommand("account", CTX), { mode: "accounts" });
    assert.deepEqual(parseMoneyCommand("accounts", CTX), { mode: "accounts" });
    assert.deepEqual(parseMoneyCommand("  Accounts  ", CTX), {
      mode: "accounts",
    });
  });

  it("parses a <name> / account <name> as account-detail when matched, including Vietnamese diacritics", () => {
    const res1 = parseMoneyCommand("a checking", CTX);
    assert.equal(res1.mode, "account-detail");
    if (res1.mode === "account-detail") {
      assert.equal(res1.account.id, "acc-checking");
      assert.equal(res1.query, "checking");
    }

    const res2 = parseMoneyCommand("account visa", CTX);
    assert.equal(res2.mode, "account-detail");
    if (res2.mode === "account-detail") {
      assert.equal(res2.account.id, "acc-visa");
    }

    const res3 = parseMoneyCommand("accounts tien mat", CTX);
    assert.equal(res3.mode, "account-detail");
    if (res3.mode === "account-detail") {
      assert.equal(res3.account.id, "acc-tien-mat");
    }
  });

  it("falls back to filtered accounts mode when a <name> has no match", () => {
    const res = parseMoneyCommand("a nonexistent", CTX);
    assert.deepEqual(res, { mode: "accounts", query: "nonexistent" });
  });

  it("parses c / category / categories as categories mode", () => {
    assert.deepEqual(parseMoneyCommand("c", CTX), { mode: "categories" });
    assert.deepEqual(parseMoneyCommand("category", CTX), { mode: "categories" });
    assert.deepEqual(parseMoneyCommand("Categories", CTX), {
      mode: "categories",
    });
  });

  it("parses c <name> / category <name> as category-detail when matched", () => {
    const res1 = parseMoneyCommand("c food", CTX);
    assert.equal(res1.mode, "category-detail");
    if (res1.mode === "category-detail") {
      assert.equal(res1.category.id, "cat-food");
      assert.equal(res1.query, "food");
    }

    const res2 = parseMoneyCommand("category an uong", CTX);
    assert.equal(res2.mode, "category-detail");
    if (res2.mode === "category-detail") {
      assert.equal(res2.category.id, "cat-an-uong");
    }
  });

  it("falls back to filtered categories mode when c <name> has no match", () => {
    const res = parseMoneyCommand("c unknowncat", CTX);
    assert.deepEqual(res, { mode: "categories", query: "unknowncat" });
  });

  it("parses t / transaction / transactions as transactions mode", () => {
    assert.deepEqual(parseMoneyCommand("t", CTX), { mode: "transactions" });
    assert.deepEqual(parseMoneyCommand("transaction", CTX), {
      mode: "transactions",
    });
    assert.deepEqual(parseMoneyCommand("Transactions", CTX), {
      mode: "transactions",
    });
  });

  it("parses s / setting / settings as settings mode", () => {
    assert.deepEqual(parseMoneyCommand("s", CTX), { mode: "settings" });
    assert.deepEqual(parseMoneyCommand("setting", CTX), { mode: "settings" });
    assert.deepEqual(parseMoneyCommand("Settings", CTX), { mode: "settings" });
  });

  it("parses r / report / reports as reports mode without hijacking r-prefixed transactions", () => {
    assert.deepEqual(parseMoneyCommand("r", CTX), { mode: "reports" });
    assert.deepEqual(parseMoneyCommand("R", CTX), { mode: "reports" });
    assert.deepEqual(parseMoneyCommand("report", CTX), { mode: "reports" });
    assert.deepEqual(parseMoneyCommand("Reports", CTX), { mode: "reports" });
    assert.deepEqual(parseMoneyCommand("rent 500", CTX), {
      mode: "add-transaction",
      raw: "rent 500",
    });
  });

  it("parses arbitrary natural-language strings as add-transaction", () => {
    assert.deepEqual(parseMoneyCommand("Lunch $18", CTX), {
      mode: "add-transaction",
      raw: "Lunch $18",
    });
    assert.deepEqual(parseMoneyCommand("  an uong 50k  ", CTX), {
      mode: "add-transaction",
      raw: "an uong 50k",
    });
  });
});

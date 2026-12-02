import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseTransactionNL } from "@/lib/money-nl-parser";

const CATEGORIES = [
  { id: "cat-food", name: "Food & Dining", kind: "expense" },
  { id: "cat-transport", name: "Transport", kind: "expense" },
  { id: "cat-salary", name: "Salary", kind: "income" },
];

const ACCOUNTS = [
  { id: "acc-checking", name: "Checking" },
  { id: "acc-visa", name: "Chase Visa" },
];

describe("parseTransactionNL", () => {
  it("parses dollar amount and expense title", () => {
    const res = parseTransactionNL("Lunch $24.50", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(res.amountMajor, 24.5);
    assert.equal(res.kind, "expense");
    assert.equal(res.currencyHint, "USD");
    assert.equal(res.title, "Lunch");
    assert.equal(res.splitHint, null);
  });

  it("parses k-suffix amount, split hint, and account match", () => {
    const res = parseTransactionNL("Split Uber 420k with Minh on Chase Visa", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(res.amountMajor, 420_000);
    assert.equal(res.kind, "expense");
    assert.equal(res.accountId, "acc-visa");
    assert.equal(res.accountName, "Chase Visa");
    assert.equal(res.splitHint, "Split with Minh");
  });

  it("parses m-suffix amount and income kind + category", () => {
    const res = parseTransactionNL("Salary 25m into Checking", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(res.amountMajor, 25_000_000);
    assert.equal(res.kind, "income");
    assert.equal(res.categoryId, "cat-salary");
    assert.equal(res.accountId, "acc-checking");
  });

  it("parses transfer kind", () => {
    const res = parseTransactionNL("Transfer 1.5m to Checking", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(res.amountMajor, 1_500_000);
    assert.equal(res.kind, "transfer");
    assert.equal(res.accountId, "acc-checking");
  });

  it("handles empty and invalid strings safely", () => {
    const empty = parseTransactionNL("   ", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(empty.amountMajor, null);
    assert.equal(empty.amountInput, "");
    assert.equal(empty.kind, "expense");
    assert.equal(empty.title, "");

    const noAmount = parseTransactionNL("Coffee at corner shop");
    assert.equal(noAmount.amountMajor, null);
    assert.equal(noAmount.title, "Coffee at corner shop");
  });
});

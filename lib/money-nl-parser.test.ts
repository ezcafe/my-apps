import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  foldDiacritics,
  parseTransactionNL,
  suggestMatchesByName,
} from "@/lib/money-nl-parser";

const CATEGORIES = [
  { id: "cat-food", name: "Food & Dining", kind: "expense" },
  { id: "cat-transport", name: "Transport", kind: "expense" },
  { id: "cat-car", name: "Car", kind: "expense" },
  { id: "cat-groc", name: "Groceries", kind: "expense" },
  { id: "cat-an-uong", name: "Ăn uống", kind: "expense" },
  { id: "cat-salary", name: "Salary", kind: "income" },
  { id: "cat-luong", name: "Tiền lương", kind: "income" },
  { id: "cat-side", name: "Side Hustle", kind: "income" },
];

const ACCOUNTS = [
  { id: "acc-checking", name: "Checking" },
  { id: "acc-visa", name: "Chase Visa" },
  { id: "acc-tcb", name: "Techcombank" },
  { id: "acc-vcb", name: "Vietcombank" },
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

  it("folds Vietnamese diacritics including đ/Đ", () => {
    assert.equal(foldDiacritics("Ăn uống"), "an uong");
    assert.equal(foldDiacritics("Tiền lương Độc lập"), "tien luong doc lap");

    const expenseRes = parseTransactionNL("an uong 50k", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(expenseRes.categoryId, "cat-an-uong");
    assert.equal(expenseRes.categoryName, "Ăn uống");
    assert.equal(expenseRes.amountMajor, 50_000);

    const incomeRes = parseTransactionNL("tien luong 20m", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(incomeRes.categoryId, "cat-luong");
    assert.equal(incomeRes.categoryName, "Tiền lương");
    assert.equal(incomeRes.kind, "income");
    assert.equal(incomeRes.amountMajor, 20_000_000);
  });

  it("enforces word-boundary safety so substrings do not false-match", () => {
    const res = parseTransactionNL("paid by card $10", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(res.categoryId, null);
    assert.equal(res.categoryName, null);
  });

  it("matches prefix >= 3 chars and acronyms >= 2 chars", () => {
    const groc = parseTransactionNL("groc 40", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(groc.categoryId, "cat-groc");

    const tooShort = parseTransactionNL("gr 40", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(tooShort.categoryId, null);

    const vcb = parseTransactionNL("vcb 500k", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(vcb.accountId, "acc-vcb");
    assert.equal(vcb.accountName, "Vietcombank");

    const tcb = parseTransactionNL("tcb 200k", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(tcb.accountId, "acc-tcb");

    const fd = parseTransactionNL("fd 100k", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(fd.categoryId, "cat-food");
  });

  it("parses transfer source (from) and destination (to/into) accounts while keeping single-account backwards compatibility", () => {
    const twoAccounts = parseTransactionNL(
      "transfer 2m from Techcombank to Vietcombank",
      { categories: CATEGORIES, accounts: ACCOUNTS },
    );
    assert.equal(twoAccounts.kind, "transfer");
    assert.equal(twoAccounts.amountMajor, 2_000_000);
    assert.equal(twoAccounts.accountId, "acc-tcb");
    assert.equal(twoAccounts.accountName, "Techcombank");
    assert.equal(twoAccounts.toAccountId, "acc-vcb");
    assert.equal(twoAccounts.toAccountName, "Vietcombank");

    const oneAccount = parseTransactionNL("Transfer 1.5m to Checking", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(oneAccount.kind, "transfer");
    assert.equal(oneAccount.accountId, "acc-checking");
    assert.equal(oneAccount.toAccountId, null);
  });

  it("infers income kind from matched income category without INCOME_RE keyword", () => {
    const res = parseTransactionNL("side hustle 5m", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    assert.equal(res.categoryId, "cat-side");
    assert.equal(res.kind, "income");
  });

  it("suggestMatchesByName returns ranked candidates for partial input", () => {
    const accMatches = suggestMatchesByName("tech", ACCOUNTS);
    assert.equal(accMatches[0]?.id, "acc-tcb");

    const catMatches = suggestMatchesByName("an uong", CATEGORIES);
    assert.equal(catMatches[0]?.id, "cat-an-uong");
  });
});

describe("transaction description", () => {
  it("matches draft fields without regard to case and validates dates", async () => {
    const { parseMoneyDescription } = await import("@/lib/money-description");
    const context = {
      accounts: [{ id: "cash", name: "Cash" }],
      categories: [{ id: "refunds", name: "Refunds", kind: "income" }],
      merchants: [{ id: "shop", name: "Corner Shop" }],
      tags: [{ id: "home", name: "Home" }],
      now: new Date(2026, 11, 9),
    };
    const parsed = parseMoneyDescription("REFUNDS from CASH at CORNER SHOP #HOME #home YESTERDAY", context);
    assert.equal(parsed.kind, "income");
    assert.equal(parsed.accountId, "cash");
    assert.equal(parsed.categoryId, "refunds");
    assert.equal(parsed.merchantId, "shop");
    assert.deepEqual(parsed.tagNames, ["Home"]);
    assert.equal(parsed.date, "2026-12-08");
    assert.equal(parseMoneyDescription("Lunch 2026-02-30", context).date, null);
    assert.deepEqual(parseMoneyDescription("Lunch #new-tag 2026-02-28", context).tagNames, ["new-tag"]);
  });
});

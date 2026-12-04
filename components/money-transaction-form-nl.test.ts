import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  syncNLFormSelections,
  type NLAutoMatchState,
} from "@/lib/money-nl-form-sync";
import { parseTransactionNL } from "@/lib/money-nl-parser";

const CATEGORIES = [
  { id: "cat-food", name: "Ăn uống", kind: "expense" },
  { id: "cat-groc", name: "Groceries", kind: "expense" },
];

const ACCOUNTS = [
  { id: "acc-tcb", name: "Techcombank" },
  { id: "acc-vcb", name: "Vietcombank" },
];

describe("syncNLFormSelections", () => {
  it("applies auto-matched category, account, and transfer toAccountId, then clears them when NL input is edited/cleared", () => {
    const initialAuto: NLAutoMatchState = {
      categoryId: null,
      accountId: null,
      toAccountId: null,
    };

    const parsed1 = parseTransactionNL("an uong 50k on tcb", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    const step1 = syncNLFormSelections({
      parsed: parsed1,
      autoMatched: initialAuto,
      currentCategoryId: "",
      currentAccountId: "",
      currentToAccountId: "",
    });
    assert.equal(step1.nextCategoryId, "cat-food");
    assert.equal(step1.nextAccountId, "acc-tcb");
    assert.equal(step1.nextAutoMatched.categoryId, "cat-food");
    assert.equal(step1.nextAutoMatched.accountId, "acc-tcb");

    // User clears the text -> stale auto-matched selections must clear
    const parsedCleared = parseTransactionNL("", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    const step2 = syncNLFormSelections({
      parsed: parsedCleared,
      autoMatched: step1.nextAutoMatched,
      currentCategoryId: step1.nextCategoryId,
      currentAccountId: step1.nextAccountId,
      currentToAccountId: step1.nextToAccountId,
    });
    assert.equal(step2.nextCategoryId, "");
    assert.equal(step2.nextAccountId, "");
    assert.equal(step2.nextAutoMatched.categoryId, null);
    assert.equal(step2.nextAutoMatched.accountId, null);
  });

  it("syncs transfer toAccountId and clears it on edit", () => {
    const parsedTransfer = parseTransactionNL(
      "transfer 2m from Techcombank to Vietcombank",
      { categories: CATEGORIES, accounts: ACCOUNTS },
    );
    const step1 = syncNLFormSelections({
      parsed: parsedTransfer,
      autoMatched: { categoryId: null, accountId: null, toAccountId: null },
      currentCategoryId: "",
      currentAccountId: "",
      currentToAccountId: "",
    });
    assert.equal(step1.nextAccountId, "acc-tcb");
    assert.equal(step1.nextToAccountId, "acc-vcb");

    const parsedEdited = parseTransactionNL("transfer 2m from Techcombank", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    const step2 = syncNLFormSelections({
      parsed: parsedEdited,
      autoMatched: step1.nextAutoMatched,
      currentCategoryId: step1.nextCategoryId,
      currentAccountId: step1.nextAccountId,
      currentToAccountId: step1.nextToAccountId,
    });
    assert.equal(step2.nextAccountId, "acc-tcb");
    assert.equal(step2.nextToAccountId, "");
  });

  it("preserves manual user selections when NL text changes or clears", () => {
    const parsed = parseTransactionNL("an uong 50k on tcb", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    // User manually picked cat-groc and acc-vcb (autoMatched is null)
    const step1 = syncNLFormSelections({
      parsed,
      autoMatched: { categoryId: null, accountId: null, toAccountId: null },
      currentCategoryId: "cat-groc",
      currentAccountId: "acc-vcb",
      currentToAccountId: "",
    });
    assert.equal(step1.nextCategoryId, "cat-groc");
    assert.equal(step1.nextAccountId, "acc-vcb");
    assert.equal(step1.nextAutoMatched.categoryId, null);
    assert.equal(step1.nextAutoMatched.accountId, null);

    // Clearing text also preserves manual selections
    const parsedEmpty = parseTransactionNL("", {
      categories: CATEGORIES,
      accounts: ACCOUNTS,
    });
    const step2 = syncNLFormSelections({
      parsed: parsedEmpty,
      autoMatched: step1.nextAutoMatched,
      currentCategoryId: step1.nextCategoryId,
      currentAccountId: step1.nextAccountId,
      currentToAccountId: step1.nextToAccountId,
    });
    assert.equal(step2.nextCategoryId, "cat-groc");
    assert.equal(step2.nextAccountId, "acc-vcb");
  });
});

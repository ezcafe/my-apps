import assert from "node:assert/strict";
import { test } from "node:test";
import { reconcileMoneyBalances } from "../scripts/audit-money-balances.mjs";

test("A2-unit audit catches offsetting account drift", () => {
  const account = (id: string, opening: string | null, balance: string, currency = "VND") => ({
    id, opening_balance_minor: opening, balance_minor: balance, currency,
  });
  const leg = (id: string, accountId: string, direction: string | null, pairId: string, amount = "20") => ({
    id, account_id: accountId, kind: "transfer", amount_minor: amount, occurred_at: "2026-01-01",
    transfer_direction: direction, transfer_pair_id: pairId, balance_applied: true, investment_linked: false,
  });
  const report = reconcileMoneyBalances({
    workspaceCurrency: "VND",
    accounts: [
      account("a", "100", "85"), account("b", "0", "15"), account("c", "50", "45"),
      account("d", "10", "10"), account("e", "0", "0"), account("f", null, "-9007199254740993"),
      account("g", "0", "0"), account("h", "0", "0", "USD"),
    ],
    transactions: [
      leg("z", "a", "out", "valid"), leg("a", "b", "in", "valid"),
      leg("c", "d", "in", "invalid"), leg("d", "e", "in", "invalid"),
      leg("e", "g", "out", "mixed"), leg("f", "h", "in", "mixed"),
    ],
    adjustments: [{ id: "adj", account_id: "c", before_minor: "50", delta_minor: "-5", after_minor: "45" }],
  });
  assert.deepEqual(report.counts, { accounts: 8, transactions: 6, adjustments: 1, ok: 1, mismatch: 2, needs_review: 5 });
  assert.deepEqual(report.accounts.slice(0, 3), [
    { accountId: "a", status: "mismatch", storedMinor: "85", expectedMinor: "80", differenceMinor: "5" },
    { accountId: "b", status: "mismatch", storedMinor: "15", expectedMinor: "20", differenceMinor: "-5" },
    { accountId: "c", status: "ok", storedMinor: "45", expectedMinor: "45", differenceMinor: "0" },
  ]);
  assert.deepEqual(report.accounts.slice(3).map(({ status, reasons }) => ({ status, reasons })), [
    { status: "needs_review", reasons: ["INVALID_PAIR"] },
    { status: "needs_review", reasons: ["INVALID_PAIR"] },
    { status: "needs_review", reasons: ["UNKNOWN_OPENING_BALANCE", "UNSAFE_STORED_MINOR"] },
    { status: "needs_review", reasons: ["MIXED_CURRENCY"] },
    { status: "needs_review", reasons: ["MIXED_CURRENCY"] },
  ]);
  assert.equal(report.accounts[5].storedMinor, "-9007199254740993");
  assert.equal(report.accounts[5].expectedMinor, undefined);
});

test("A2-unit audit identifies unclear history and preserves unsafe amounts", () => {
  const report = reconcileMoneyBalances({
    workspaceCurrency: null,
    accounts: [{ id: "account", opening_balance_minor: "0", balance_minor: "0", currency: "VND" }],
    transactions: [
      { id: "unsafe", account_id: "account", kind: "income", amount_minor: "9007199254740993",
        occurred_at: "2026-01-01", transfer_direction: null, transfer_pair_id: null,
        balance_applied: null, investment_linked: true },
      { id: "orphan", account_id: "missing", kind: "income", amount_minor: "100",
        occurred_at: "2026-01-01", transfer_direction: null, transfer_pair_id: null,
        balance_applied: true, investment_linked: false },
    ],
    adjustments: [],
  });
  assert.deepEqual(report.accounts[0].reasons, ["UNKNOWN_INVESTMENT_EFFECT", "UNSAFE_STORED_MINOR"]);
  assert.deepEqual(report.findings, [
    { transactionId: "unsafe", amountMinor: "9007199254740993", reasons: ["UNKNOWN_INVESTMENT_EFFECT", "UNSAFE_STORED_MINOR"] },
    { transactionId: "orphan", amountMinor: "100", reasons: ["MISSING_ACCOUNT"] },
  ]);
});

test("B3-core safe minor round trip and rejects unsafe Drizzle values", async () => {
  const { moneyAccount, moneyTransaction } = await import("../db/schema/money");
  const { formatMinor, minorToMajorInput, parseMajorToMinor } = await import("../lib/format-money");
  const max = Number.MAX_SAFE_INTEGER;
  assert.equal(formatMinor(3_000_000_000, "VND"), "3.000.000.000₫");
  assert.equal(formatMinor(101, "USD"), "$1.01");
  assert.equal(minorToMajorInput(max - 1, "USD"), "90071992547409.90");
  assert.equal(minorToMajorInput(max, "USD"), "90071992547409.91");
  assert.equal(minorToMajorInput(-max, "USD"), "-90071992547409.91");
  assert.equal(parseMajorToMinor("90071992547409.91", "USD"), max);
  assert.equal(parseMajorToMinor("-90071992547409.91", "USD"), -max);
  assert.equal(parseMajorToMinor("90071992547409.92", "USD"), null);
  for (const column of [moneyAccount.balanceMinor, moneyTransaction.amountMinor]) {
    assert.equal(column.mapFromDriverValue("3000000000"), 3_000_000_000);
    assert.equal(column.mapFromDriverValue("9007199254740991"), max);
    assert.equal(column.mapFromDriverValue("-9007199254740991"), -max);
    assert.equal(column.mapToDriverValue(max), "9007199254740991");
    assert.throws(() => column.mapFromDriverValue("9007199254740993"), { reason: "UNSAFE_STORED_MINOR" });
    assert.throws(() => column.mapFromDriverValue("-9007199254740993"), { reason: "UNSAFE_STORED_MINOR" });
    assert.throws(() => column.mapToDriverValue(max + 1), { reason: "INVALID_MINOR" });
  }
});

test("B3-core signed transaction effect cannot overflow a safe account total", async () => {
  const { accountEffectsForRows } = await import("../lib/money-account-balance");
  const entry = (amountMinor: number) => ({
    id: "record", accountId: "account", kind: "income" as const,
    amountMinor, occurredAt: new Date(), createdAt: new Date(), transferPairId: null,
  });
  assert.equal(accountEffectsForRows([entry(3_000_000_000), entry(101)], null).get("account"), 3_000_000_101);
  assert.throws(() => accountEffectsForRows([entry(Number.MAX_SAFE_INTEGER), entry(1)], null), { reason: "INVALID_MINOR" });
});

test("D1 reversed ids cannot reverse money", async () => {
  const { effectOnAccount, sortTransferPairRows } = await import("./money-account-balance");
  const occurredAt = new Date("2026-12-14T10:00:00Z");
  const details = { kind: "transfer", amountMinor: 100000, occurredAt, createdAt: occurredAt, transferPairId: "pair" } as const;
  const out = { ...details, id: "z", accountId: "A", transferDirection: "out" } as const;
  const incoming = { ...details, id: "a", accountId: "B", transferDirection: "in" } as const;
  const pair = sortTransferPairRows([incoming, out]);
  assert.equal(effectOnAccount(out, pair), -100000);
  assert.equal(effectOnAccount(incoming, pair), 100000);
});

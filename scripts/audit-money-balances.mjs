const MAX_MINOR = BigInt(Number.MAX_SAFE_INTEGER);
const safe = (value) => value >= -MAX_MINOR && value <= MAX_MINOR;

export function reconcileMoneyBalances({ workspaceCurrency, accounts, transactions, adjustments }) {
  const findings = [];
  const states = new Map(accounts.map((account) => {
    const opening = account.opening_balance_minor === null ? null : BigInt(account.opening_balance_minor);
    const reasons = new Set();
    if (opening === null) reasons.add("UNKNOWN_OPENING_BALANCE");
    if ((opening !== null && !safe(opening)) || !safe(BigInt(account.balance_minor))) {
      reasons.add("UNSAFE_STORED_MINOR");
    }
    if (workspaceCurrency !== null && account.currency !== workspaceCurrency) reasons.add("MIXED_CURRENCY");
    return [account.id, { account, expected: opening ?? 0n, reasons }];
  }));

  const pairs = new Map();
  for (const transaction of transactions) {
    if (transaction.transfer_pair_id !== null) {
      const pair = pairs.get(transaction.transfer_pair_id) ?? [];
      pair.push(transaction);
      pairs.set(transaction.transfer_pair_id, pair);
    }
  }

  for (const transaction of transactions) {
    const state = states.get(transaction.account_id);
    const amount = BigInt(transaction.amount_minor);
    const reasons = new Set();
    if (!state) reasons.add("MISSING_ACCOUNT");
    if (!safe(amount)) reasons.add("UNSAFE_STORED_MINOR");
    if (transaction.investment_link_missing) reasons.add("MISSING_INVESTMENT_LINK");
    if (transaction.investment_linked && transaction.balance_applied !== true) {
      reasons.add("UNKNOWN_INVESTMENT_EFFECT");
    }
    if (transaction.kind === "transfer" && transaction.transfer_direction === null) {
      reasons.add("MISSING_DIRECTION");
    }
    if ((transaction.kind === "transfer") !== (transaction.transfer_pair_id !== null)) {
      reasons.add("INVALID_PAIR");
    }
    if (reasons.size) {
      for (const reason of reasons) state?.reasons.add(reason);
      findings.push({ transactionId: transaction.id, amountMinor: transaction.amount_minor, reasons: [...reasons].sort() });
    }
    if (transaction.transfer_pair_id === null && transaction.kind !== "transfer" && state) {
      state.expected += transaction.kind === "income" ? amount : -amount;
    }
  }

  for (const [pairId, pair] of pairs) {
    const reasons = new Set();
    const [first, second] = pair;
    if (!second || pair.length !== 2 || pair.some((row) => row.kind !== "transfer") ||
        first.account_id === second.account_id || first.amount_minor !== second.amount_minor ||
        BigInt(first.amount_minor) <= 0n || first.occurred_at !== second.occurred_at) {
      reasons.add("INVALID_PAIR");
    }
    const outgoing = pair.find((row) => row.transfer_direction === "out");
    const incoming = pair.find((row) => row.transfer_direction === "in");
    if (pair.some((row) => row.transfer_direction === null)) {
      reasons.add("MISSING_DIRECTION");
    } else if (!outgoing || !incoming) {
      reasons.add("INVALID_PAIR");
    }
    const involved = pair.map((row) => states.get(row.account_id));
    if (involved.some((state) => !state)) reasons.add("MISSING_ACCOUNT");
    if (new Set(involved.flatMap((state) => state ? [state.account.currency] : [])).size > 1 ||
        involved.some((state) => state && workspaceCurrency !== null && state.account.currency !== workspaceCurrency)) {
      reasons.add("MIXED_CURRENCY");
    }
    if (pair.some((row) => !safe(BigInt(row.amount_minor)))) reasons.add("UNSAFE_STORED_MINOR");
    if (pair.some((row) => row.investment_link_missing)) reasons.add("MISSING_INVESTMENT_LINK");
    if (pair.some((row) => row.investment_linked && row.balance_applied !== true)) {
      reasons.add("UNKNOWN_INVESTMENT_EFFECT");
    }
    if (reasons.size) {
      for (const state of involved) for (const reason of reasons) state?.reasons.add(reason);
      findings.push({ pairId, reasons: [...reasons].sort() });
    } else {
      states.get(outgoing.account_id).expected -= BigInt(outgoing.amount_minor);
      states.get(incoming.account_id).expected += BigInt(incoming.amount_minor);
    }
  }

  for (const adjustment of adjustments) {
    const state = states.get(adjustment.account_id);
    const before = BigInt(adjustment.before_minor);
    const delta = BigInt(adjustment.delta_minor);
    const after = BigInt(adjustment.after_minor);
    const reasons = [];
    if (delta === 0n || before + delta !== after) reasons.push("INVALID_ADJUSTMENT");
    if (!state) reasons.push("MISSING_ACCOUNT");
    if (![before, delta, after].every(safe)) reasons.push("UNSAFE_STORED_MINOR");
    if (reasons.length) {
      for (const reason of reasons) state?.reasons.add(reason);
      findings.push({ adjustmentId: adjustment.id, reasons });
    } else {
      state.expected += delta;
    }
  }

  const counts = { accounts: accounts.length, transactions: transactions.length, adjustments: adjustments.length,
    ok: 0, mismatch: 0, needs_review: 0 };
  const accountResults = [...states.values()].map(({ account, expected, reasons }) => {
    const base = { accountId: account.id, storedMinor: account.balance_minor };
    if (reasons.size === 0 && !safe(expected)) reasons.add("UNSAFE_EXPECTED_MINOR");
    if (reasons.size) {
      counts.needs_review++;
      return { ...base, status: "needs_review", reasons: [...reasons].sort() };
    }
    const difference = BigInt(account.balance_minor) - expected;
    const status = difference === 0n ? "ok" : "mismatch";
    counts[status]++;
    return { ...base, status, expectedMinor: expected.toString(), differenceMinor: difference.toString() };
  });
  return { counts, accounts: accountResults, findings };
}

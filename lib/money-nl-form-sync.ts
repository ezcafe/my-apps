import type { ParsedTransactionNL } from "@/lib/money-nl-parser";

export type NLAutoMatchState = {
  categoryId: string | null;
  accountId: string | null;
  toAccountId: string | null;
};

export type NLFormSyncInput = {
  parsed: ParsedTransactionNL;
  autoMatched: NLAutoMatchState;
  currentCategoryId: string;
  currentAccountId: string;
  currentToAccountId: string;
};

export type NLFormSyncResult = {
  nextCategoryId: string;
  nextAccountId: string;
  nextToAccountId: string;
  nextAutoMatched: NLAutoMatchState;
};

function syncField(
  parsedVal: string | null,
  autoVal: string | null,
  currentVal: string,
): { nextVal: string; nextAuto: string | null } {
  const isManual = currentVal !== "" && currentVal !== autoVal;
  if (isManual) {
    return { nextVal: currentVal, nextAuto: null };
  }
  if (parsedVal) {
    return { nextVal: parsedVal, nextAuto: parsedVal };
  }
  if (currentVal !== "" && currentVal === autoVal) {
    return { nextVal: "", nextAuto: null };
  }
  return { nextVal: currentVal, nextAuto: null };
}

/**
 * Syncs parsed NL selections into form state while clearing stale auto-matched
 * values on text edit/clear and preserving manual user selections.
 */
export function syncNLFormSelections(input: NLFormSyncInput): NLFormSyncResult {
  const cat = syncField(
    input.parsed.categoryId,
    input.autoMatched.categoryId,
    input.currentCategoryId,
  );
  const acc = syncField(
    input.parsed.accountId,
    input.autoMatched.accountId,
    input.currentAccountId,
  );
  const toAcc = syncField(
    input.parsed.kind === "transfer" ? input.parsed.toAccountId : null,
    input.autoMatched.toAccountId,
    input.currentToAccountId,
  );

  return {
    nextCategoryId: cat.nextVal,
    nextAccountId: acc.nextVal,
    nextToAccountId: toAcc.nextVal,
    nextAutoMatched: {
      categoryId: cat.nextAuto,
      accountId: acc.nextAuto,
      toAccountId: toAcc.nextAuto,
    },
  };
}

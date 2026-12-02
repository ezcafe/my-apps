export type NLParserCategory = {
  id: string;
  name: string;
  kind?: string;
};

export type NLParserAccount = {
  id: string;
  name: string;
};

export type NLParserContext = {
  categories?: readonly NLParserCategory[];
  accounts?: readonly NLParserAccount[];
  currency?: string;
};

export type ParsedTransactionNL = {
  amountMajor: number | null;
  amountInput: string;
  kind: "expense" | "income" | "transfer";
  categoryId: string | null;
  categoryName: string | null;
  accountId: string | null;
  accountName: string | null;
  title: string;
  splitHint: string | null;
  currencyHint: string | null;
};

const INCOME_RE =
  /\b(salary|payroll|bonus|refund|received|income|dividend|freelance|cashback)\b/i;
const TRANSFER_RE = /\b(transfer|move|wire)\b/i;
const SPLIT_WITH_RE = /\bsplit\b.*?\bwith\s+([A-Za-z0-9_.-]+)/i;
const AMOUNT_RE =
  /(?:^|\s)(\$)?(\d+(?:[.,_]\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*([kKmM])?(?:\s*(VND|USD|₫|đ))?(?=\s|$)/;

function detectKind(text: string): "expense" | "income" | "transfer" {
  if (TRANSFER_RE.test(text)) return "transfer";
  if (INCOME_RE.test(text)) return "income";
  return "expense";
}

function matchBestByName<T extends { id: string; name: string }>(
  textLower: string,
  items: readonly T[],
): T | null {
  let best: T | null = null;
  let bestLen = 0;
  for (const item of items) {
    const nameLower = item.name.trim().toLowerCase();
    if (!nameLower) continue;
    if (textLower.includes(nameLower) && nameLower.length > bestLen) {
      best = item;
      bestLen = nameLower.length;
      continue;
    }
    const words = nameLower.split(/[\s&/,-]+/).filter((w) => w.length >= 3);
    for (const w of words) {
      if (textLower.includes(w) && w.length > bestLen) {
        best = item;
        bestLen = w.length;
      }
    }
  }
  return best;
}

/**
 * Parses a natural-language transaction string (e.g. "Lunch $24.50", "Split Uber 420k with Minh")
 * into structured form prefill fields.
 */
export function parseTransactionNL(
  rawInput: string,
  context: NLParserContext = {},
): ParsedTransactionNL {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      amountMajor: null,
      amountInput: "",
      kind: "expense",
      categoryId: null,
      categoryName: null,
      accountId: null,
      accountName: null,
      title: "",
      splitHint: null,
      currencyHint: null,
    };
  }

  const kind = detectKind(trimmed);
  let amountMajor: number | null = null;
  let amountInput = "";
  let currencyHint: string | null = null;
  let titleSource = trimmed;

  const match = AMOUNT_RE.exec(trimmed);
  if (match) {
    const dollarPrefix = match[1];
    const numStr = (match[2] ?? "").replace(/[,_]/g, "");
    const suffix = (match[3] ?? "").toLowerCase();
    const curToken = (match[4] ?? "").toUpperCase();
    const parsed = Number.parseFloat(numStr);
    if (Number.isFinite(parsed) && parsed > 0) {
      const mult = suffix === "k" ? 1_000 : suffix === "m" ? 1_000_000 : 1;
      amountMajor = Math.round(parsed * mult * 100) / 100;
      amountInput = String(amountMajor);
    }
    if (dollarPrefix === "$" || curToken === "USD") {
      currencyHint = "USD";
    } else if (curToken === "VND" || curToken === "Đ" || match[4] === "₫") {
      currencyHint = "VND";
    }
    if (match[0]) {
      titleSource = `${trimmed.slice(0, match.index)} ${trimmed.slice(match.index + match[0].length)}`;
    }
  }

  const splitMatch = SPLIT_WITH_RE.exec(trimmed);
  const splitHint = splitMatch?.[1] ? `Split with ${splitMatch[1]}` : null;

  const lower = trimmed.toLowerCase();
  const categories = context.categories ?? [];
  const kindFilteredCategories =
    kind === "transfer"
      ? []
      : categories.filter((c) => !c.kind || c.kind === kind);
  const matchedCategory =
    matchBestByName(lower, kindFilteredCategories) ??
    (kind === "transfer" ? null : matchBestByName(lower, categories));

  const matchedAccount = matchBestByName(lower, context.accounts ?? []);

  const title = titleSource.replace(/\s+/g, " ").trim();

  return {
    amountMajor,
    amountInput,
    kind,
    categoryId: matchedCategory?.id ?? null,
    categoryName: matchedCategory?.name ?? null,
    accountId: matchedAccount?.id ?? null,
    accountName: matchedAccount?.name ?? null,
    title,
    splitHint,
    currencyHint,
  };
}

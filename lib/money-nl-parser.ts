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
  toAccountId: string | null;
  toAccountName: string | null;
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

const SOURCE_CLAUSE_RE =
  /\b(?:from|on|via|with|using)\s+(.+?)(?=\s+\b(?:to|into|for|split)\b|$)/i;
const DEST_CLAUSE_RE =
  /\b(?:to|into)\s+(.+?)(?=\s+\b(?:from|on|via|with|using|for|split)\b|$)/i;

const STOPWORDS = new Set([
  "and",
  "or",
  "of",
  "the",
  "for",
  "in",
  "on",
  "to",
  "at",
  "by",
  "from",
  "into",
  "with",
  "via",
  "using",
  "paid",
]);

/**
 * Folds Unicode diacritics (including Vietnamese đ/Đ) to ASCII lowercase.
 */
export function foldDiacritics(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function hasWordBoundaryMatch(foldedText: string, phrase: string): boolean {
  if (!phrase) return false;
  const pattern = new RegExp(
    `(?:^|[^a-z0-9])${escapeRegExp(phrase)}(?:$|[^a-z0-9])`,
  );
  return pattern.test(foldedText);
}

function tokenize(folded: string): string[] {
  return folded.split(/[^a-z0-9]+/).filter(Boolean);
}

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (let j = 0; j < haystack.length && i < needle.length; j += 1) {
    if (needle[i] === haystack[j]) i += 1;
  }
  return i === needle.length;
}

function scoreNameMatch(foldedText: string, rawName: string): number {
  const foldedName = foldDiacritics(rawName.trim());
  if (!foldedName) return 0;

  // Tier 4: exact full-name word-boundary match
  if (hasWordBoundaryMatch(foldedText, foldedName)) {
    return 4000 + foldedName.length;
  }

  const nameWords = tokenize(foldedName);

  // Tier 3: individual name word (>= 2 chars, non-stopword) word-boundary match
  let bestWordScore = 0;
  for (const w of nameWords) {
    if (w.length < 2 || STOPWORDS.has(w)) continue;
    if (hasWordBoundaryMatch(foldedText, w)) {
      bestWordScore = Math.max(bestWordScore, 3000 + w.length);
    }
  }
  if (bestWordScore > 0) return bestWordScore;

  const inputTokens = tokenize(foldedText);

  // Tier 2: input token (>= 3 chars) is a prefix of full name or any name word
  let bestPrefixScore = 0;
  for (const token of inputTokens) {
    if (token.length < 3 || STOPWORDS.has(token)) continue;
    if (foldedName.startsWith(token)) {
      bestPrefixScore = Math.max(bestPrefixScore, 2000 + token.length);
      continue;
    }
    for (const w of nameWords) {
      if (w.startsWith(token)) {
        bestPrefixScore = Math.max(bestPrefixScore, 2000 + token.length);
      }
    }
  }
  if (bestPrefixScore > 0) return bestPrefixScore;

  // Tier 1: acronym match (>= 2 chars for multi-word initials, >= 3 chars for single-word)
  const significantWords = nameWords.filter((w) => !STOPWORDS.has(w));
  const multiWordInitials =
    significantWords.length >= 2
      ? significantWords.map((w) => w[0]).join("")
      : "";

  let bestAcronymScore = 0;
  for (const token of inputTokens) {
    if (token.length < 2 || STOPWORDS.has(token)) continue;
    if (multiWordInitials && token === multiWordInitials) {
      bestAcronymScore = Math.max(bestAcronymScore, 1000 + token.length);
      continue;
    }
    if (token.length >= 3) {
      for (const w of significantWords) {
        if (
          w.length >= 6 &&
          token[0] === w[0] &&
          isSubsequence(token, w)
        ) {
          bestAcronymScore = Math.max(bestAcronymScore, 900 + token.length);
        }
      }
    }
  }

  return bestAcronymScore;
}

/**
 * Returns top ranked matches from `items` for a natural-language query.
 */
export function suggestMatchesByName<T extends { id: string; name: string }>(
  text: string,
  items: readonly T[],
  limit = 3,
): T[] {
  const foldedText = foldDiacritics(text.trim());
  if (!foldedText || items.length === 0) return [];

  const scored: Array<{ item: T; score: number }> = [];
  for (const item of items) {
    const score = scoreNameMatch(foldedText, item.name);
    if (score > 0) {
      scored.push({ item, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.item);
}

export function matchBestByName<T extends { id: string; name: string }>(
  text: string,
  items: readonly T[],
): T | null {
  return suggestMatchesByName(text, items, 1)[0] ?? null;
}

function detectKind(text: string): "expense" | "income" | "transfer" {
  if (TRANSFER_RE.test(text)) return "transfer";
  if (INCOME_RE.test(text)) return "income";
  return "expense";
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
      toAccountId: null,
      toAccountName: null,
      title: "",
      splitHint: null,
      currencyHint: null,
    };
  }

  let kind = detectKind(trimmed);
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

  const categories = context.categories ?? [];
  const kindFilteredCategories =
    kind === "transfer"
      ? []
      : categories.filter((c) => !c.kind || c.kind === kind);
  const matchedCategory =
    matchBestByName(trimmed, kindFilteredCategories) ??
    (kind === "transfer" ? null : matchBestByName(trimmed, categories));

  if (kind === "expense" && matchedCategory?.kind === "income") {
    kind = "income";
  }

  const accounts = context.accounts ?? [];
  let matchedAccount: NLParserAccount | null = null;
  let matchedToAccount: NLParserAccount | null = null;

  if (kind === "transfer") {
    const sourceClause = SOURCE_CLAUSE_RE.exec(trimmed)?.[1] ?? "";
    const destClause = DEST_CLAUSE_RE.exec(trimmed)?.[1] ?? "";
    const sourceAcc = sourceClause ? matchBestByName(sourceClause, accounts) : null;
    const destAcc = destClause ? matchBestByName(destClause, accounts) : null;

    if (sourceAcc && destAcc && sourceAcc.id !== destAcc.id) {
      matchedAccount = sourceAcc;
      matchedToAccount = destAcc;
    } else if (sourceAcc) {
      matchedAccount = sourceAcc;
    } else if (destAcc) {
      // Single-account transfer (e.g. "Transfer 1.5m to Checking") keeps accountId populated
      matchedAccount = destAcc;
    } else {
      matchedAccount = matchBestByName(trimmed, accounts);
    }
  } else {
    matchedAccount = matchBestByName(trimmed, accounts);
  }

  const title = titleSource.replace(/\s+/g, " ").trim();

  return {
    amountMajor,
    amountInput,
    kind,
    categoryId: matchedCategory?.id ?? null,
    categoryName: matchedCategory?.name ?? null,
    accountId: matchedAccount?.id ?? null,
    accountName: matchedAccount?.name ?? null,
    toAccountId: matchedToAccount?.id ?? null,
    toAccountName: matchedToAccount?.name ?? null,
    title,
    splitHint,
    currencyHint,
  };
}

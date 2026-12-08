import { parseLocalDateString, toLocalDateString } from "@/lib/money-date-calendar";
import {
  foldDiacritics,
  hasWordBoundaryMatch,
  parseTransactionNL,
  type NLParserContext,
} from "@/lib/money-nl-parser";

type NamedItem = { id: string; name: string };
type DescriptionContext = NLParserContext & {
  merchants?: readonly NamedItem[];
  tags?: readonly NamedItem[];
  now?: Date;
};

const datePattern = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|today|yesterday)\b/i;

export function parseMoneyDescription(description: string, context: DescriptionContext = {}) {
  const explicitTags = [...description.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)].map((match) => match[1]);
  const text = description.replace(/(?:^|\s)#[\p{L}\p{N}_-]+/gu, " ");
  const dateToken = datePattern.exec(text)?.[0].toLowerCase();
  let date: string | null = null;
  if (dateToken === "today" || dateToken === "yesterday") {
    const local = new Date(context.now ?? new Date());
    if (dateToken === "yesterday") local.setDate(local.getDate() - 1);
    date = toLocalDateString(local);
  } else if (dateToken) {
    const parts = dateToken.split("/");
    const iso = parts.length === 3
      ? `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`
      : dateToken;
    if (parseLocalDateString(iso)) date = iso;
  }

  const body = text.replace(datePattern, " ");
  const folded = foldDiacritics(body);
  const matched = (item: NamedItem) => hasWordBoundaryMatch(folded, foldDiacritics(item.name));
  const merchant = (context.merchants ?? []).filter(matched)
    .sort((a, b) => b.name.length - a.name.length)[0];
  const tagsByName = new Map((context.tags ?? []).map((tag) => [foldDiacritics(tag.name), tag.name]));
  const tagNames = new Map((context.tags ?? []).filter(matched).map((tag) => [foldDiacritics(tag.name), tag.name]));
  for (const name of explicitTags) {
    const key = foldDiacritics(name);
    if (!tagNames.has(key)) tagNames.set(key, tagsByName.get(key) ?? name);
  }

  return { ...parseTransactionNL(body, context), merchantId: merchant?.id ?? null, tagNames: [...tagNames.values()], date };
}

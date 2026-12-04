import { matchBestByName } from "@/lib/money-nl-parser";

export type MoneyCommandNamedItem = {
  id: string;
  name: string;
};

export type MoneyCommandContext<
  TAcc extends MoneyCommandNamedItem = MoneyCommandNamedItem,
  TCat extends MoneyCommandNamedItem = MoneyCommandNamedItem,
> = {
  accounts: readonly TAcc[];
  categories: readonly TCat[];
};

export type MoneyCommandIntent<
  TAcc extends MoneyCommandNamedItem = MoneyCommandNamedItem,
  TCat extends MoneyCommandNamedItem = MoneyCommandNamedItem,
> =
  | { mode: "home" }
  | { mode: "accounts"; query?: string }
  | { mode: "account-detail"; account: TAcc; query: string }
  | { mode: "categories"; query?: string }
  | { mode: "category-detail"; category: TCat; query: string }
  | { mode: "transactions" }
  | { mode: "reports" }
  | { mode: "settings" }
  | { mode: "add-transaction"; raw: string };

const ACCOUNT_EXACT_RE = /^(?:a|account|accounts)$/i;
const ACCOUNT_PREFIX_RE = /^(?:a|account|accounts)\s+(.+)$/i;
const CATEGORY_EXACT_RE = /^(?:c|category|categories)$/i;
const CATEGORY_PREFIX_RE = /^(?:c|category|categories)\s+(.+)$/i;
const TRANSACTIONS_EXACT_RE = /^(?:t|transaction|transactions)$/i;
const REPORTS_EXACT_RE = /^(?:r|report|reports)$/i;
const SETTINGS_EXACT_RE = /^(?:s|setting|settings)$/i;

/**
 * Parses unified `/money` command-bar input into either a view navigation intent
 * (`home`, `accounts`, `account-detail`, `categories`, `category-detail`, `transactions`, `settings`)
 * or an inline natural-language transaction draft (`add-transaction`).
 */
export function parseMoneyCommand<
  TAcc extends MoneyCommandNamedItem = MoneyCommandNamedItem,
  TCat extends MoneyCommandNamedItem = MoneyCommandNamedItem,
>(
  rawInput: string,
  context: MoneyCommandContext<TAcc, TCat>,
): MoneyCommandIntent<TAcc, TCat> {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { mode: "home" };
  }

  if (ACCOUNT_EXACT_RE.test(trimmed)) {
    return { mode: "accounts" };
  }

  const accountPrefixMatch = ACCOUNT_PREFIX_RE.exec(trimmed);
  if (accountPrefixMatch) {
    const query = accountPrefixMatch[1].trim();
    const matched = matchBestByName(query, context.accounts);
    if (matched) {
      return { mode: "account-detail", account: matched, query };
    }
    return { mode: "accounts", query };
  }

  if (CATEGORY_EXACT_RE.test(trimmed)) {
    return { mode: "categories" };
  }

  const categoryPrefixMatch = CATEGORY_PREFIX_RE.exec(trimmed);
  if (categoryPrefixMatch) {
    const query = categoryPrefixMatch[1].trim();
    const matched = matchBestByName(query, context.categories);
    if (matched) {
      return { mode: "category-detail", category: matched, query };
    }
    return { mode: "categories", query };
  }

  if (TRANSACTIONS_EXACT_RE.test(trimmed)) {
    return { mode: "transactions" };
  }

  if (REPORTS_EXACT_RE.test(trimmed)) {
    return { mode: "reports" };
  }

  if (SETTINGS_EXACT_RE.test(trimmed)) {
    return { mode: "settings" };
  }

  return { mode: "add-transaction", raw: trimmed };
}

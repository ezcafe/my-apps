type SearchParams = Record<string, string | string[] | undefined>;
const MONEY_HOME_VIEWS = ["accounts", "categories", "transactions", "reports", "settings", "quick-add"] as const;
export type MoneyHomeView = (typeof MONEY_HOME_VIEWS)[number];

const MONEY_VIEW_PATH: Record<MoneyHomeView, string> = {
  accounts: "/money/accounts",
  categories: "/money/categories",
  transactions: "/money/transactions",
  reports: "/money/insights",
  settings: "/money/settings",
  "quick-add": "/money/new",
};

export function parseMoneyHomeView(value?: string | null): MoneyHomeView | undefined {
  return MONEY_HOME_VIEWS.find((view) => view === value);
}

export function moneyHomeUrl(
  view: MoneyHomeView,
  search: SearchParams = {},
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (key === "view" || value === undefined) continue;
    for (const item of typeof value === "string" ? [value] : value) {
      params.append(key, item);
    }
  }
  return params.size ? `${MONEY_VIEW_PATH[view]}?${params}` : MONEY_VIEW_PATH[view];
}

export function moneyTransactionEditUrl(id: string, returnTo?: string) {
  return moneyHomeUrl("transactions", { edit: id, returnTo });
}

export function moneyFullEditHistoryUrl(current: URL, id: string | null) {
  if (current.pathname !== MONEY_VIEW_PATH.transactions && (current.pathname !== "/money" || current.searchParams.get("view") !== "transactions")) {
    return undefined;
  }
  const params = new URLSearchParams(current.searchParams);
  if (id === null) params.delete("edit");
  else params.set("edit", id);
  return `${current.pathname}${params.size ? `?${params}` : ""}${current.hash}`;
}

export function resolveMoneyEditReturn(raw?: string | null) {
  switch (raw) {
    case "/money/bills":
    case "/money/savings":
    case "/loans":
    case "/investments":
    case "/investments/insights":
      return raw;
    case "/money/loans":
      return "/loans";
    case "/money/insights":
    case "/money/analytics":
    case "/money?view=reports":
      return moneyHomeUrl("reports");
    case "/money":
    case "/money/spending":
      return "/money";
    case "/money/transactions":
      return raw;
    default:
      return moneyHomeUrl("transactions");
  }
}

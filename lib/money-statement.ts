import { buildQuery } from "./analytics-build-query";
import { defaultAnalyticsFilters } from "./analytics-default-filters";
import {
  MONEY_LEDGER_SPENDING,
  mergeLedgerPresetQuery,
  type MoneyLedgerEmptyState,
} from "./money-ledger-presets";
import type { UsageRankedItem } from "./money-usage-quick-pick";

const STATEMENT_MONTH_RE = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/;
const STATEMENT_MONTH_FORMATTER = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatStatementMonthChoice(year: number, monthIndex: number): UsageRankedItem {
  const utc = new Date(Date.UTC(year, monthIndex, 1));
  return {
    id: `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}`,
    label: STATEMENT_MONTH_FORMATTER.format(utc),
  };
}

export const MONEY_YESTERDAY_ACTIVITY_EMPTY: MoneyLedgerEmptyState = {
  title: "No transactions yesterday",
  description: "Clean slate — zero spending activity yesterday.",
  icon: "achievement",
  accentChartIndex: 0,
  tone: "achievement",
};

export function moneyStatementMonthChoices(
  selectedMonth?: string | null,
  now = new Date(),
  count = 24,
): UsageRankedItem[] {
  const baseYear = now.getFullYear();
  const baseMonthIndex = now.getMonth();
  const choices = Array.from({ length: count }, (_, i) =>
    formatStatementMonthChoice(baseYear, baseMonthIndex - i),
  );
  if (
    selectedMonth &&
    STATEMENT_MONTH_RE.test(selectedMonth) &&
    !choices.some((choice) => choice.id === selectedMonth)
  ) {
    const [year, monthNumber] = selectedMonth.split("-").map(Number);
    choices.push(formatStatementMonthChoice(year, monthNumber - 1));
  }
  return choices;
}

export function moneyYesterdayBounds(now = new Date()): {
  fromDate: string;
  toDate: string;
} {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const day = `${yesterday.getFullYear()}-${pad2(yesterday.getMonth() + 1)}-${pad2(yesterday.getDate())}`;
  return { fromDate: day, toDate: day };
}

export function moneyYesterdayActivityQuery(now = new Date()): string {
  const { fromDate, toDate } = moneyYesterdayBounds(now);
  return mergeLedgerPresetQuery(
    buildQuery({ ...defaultAnalyticsFilters(now), fromDate, toDate }),
    MONEY_LEDGER_SPENDING,
  );
}

export const MONEY_STATEMENT_LIST = "border-t border-border";
export const MONEY_STATEMENT_DIVIDER = "border-b border-border";
export const MONEY_STATEMENT_COLUMNS =
  "grid-cols-[3.25rem_minmax(0,1fr)_minmax(4.5rem,auto)]";
export const MONEY_STATEMENT_ROW =
  `fx-press grid min-h-12 ${MONEY_STATEMENT_COLUMNS} items-baseline gap-3 py-3 text-foreground transition-colors hover:text-accent`;
export const MONEY_STATEMENT_DESCRIPTION = "min-w-0 [overflow-wrap:anywhere]";
export const MONEY_STATEMENT_ROW_AMOUNT =
  "max-w-[min(35cqi,16ch)] text-end font-medium [overflow-wrap:anywhere]";

export function formatStatementDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  });
}

export function moneyStatementMonth(month?: string | null, now = new Date()) {
  if (!month || !STATEMENT_MONTH_RE.test(month)) return defaultAnalyticsFilters(now);
  const [year, monthNumber] = month.split("-").map(Number);
  return defaultAnalyticsFilters(new Date(year, monthNumber - 1, 1));
}

export function moneyStatementLedgerHref(month: string) {
  return `/money/transactions?${new URLSearchParams({ scope: "spending", month })}`;
}

export function moneyDetailReturn(raw?: string | null) {
  const fallback = "/money/transactions";
  if (raw === "/investments") return raw;
  if (!raw?.startsWith("/money")) return fallback;
  const url = new URL(raw, "https://money.invalid");
  if (url.origin !== "https://money.invalid" || !["/money", fallback, "/money/bills", "/money/savings"].includes(url.pathname)) return fallback;
  return url.pathname + url.search;
}

export function moneyCurrencyAccountScope(
  query: string,
  accounts: readonly { id: string; currency: string }[],
  currency: string,
) {
  const params = new URLSearchParams(query);
  const selected = new Set(params.getAll("accountIds"));
  const eligible = accounts.filter((account) =>
    account.currency === currency && (selected.size === 0 || selected.has(account.id))
  );
  if (eligible.length === 0) return null;
  params.delete("accountIds");
  for (const account of eligible) params.append("accountIds", account.id);
  return params.toString();
}

const ledgerDimensions = ["accountIds", "categoryIds", "merchantIds", "tagIds", "recurrenceSourceIds"] as const;

export function moneyLedgerFilters(query?: string) {
  const params = new URLSearchParams(query);
  const filters = moneyStatementMonth(params.get("month"));
  for (const key of ["fromDate", "toDate"] as const) {
    const value = params.get(key);
    if (value === "" || (value && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value)) filters[key] = value;
  }
  for (const key of ledgerDimensions) filters[key] = params.getAll(key).filter(Boolean);
  filters.kinds = params.getAll("kinds").filter(kind => kind === "income" || kind === "expense" || kind === "transfer");
  const recurrence = params.get("recurrence");
  if (recurrence === "recurring" || recurrence === "one-time") filters.recurrence = recurrence;
  return filters;
}

export function moneyLedgerReturnHref(filters: ReturnType<typeof moneyLedgerFilters>, month: string | null, spending: boolean) {
  const params = new URLSearchParams({ fromDate: filters.fromDate, toDate: filters.toDate });
  if (month) params.set("month", month);
  if (spending) params.set("scope", "spending");
  for (const key of [...ledgerDimensions, "kinds"] as const) {
    for (const value of filters[key]) params.append(key, value);
  }
  if (filters.recurrence !== "all") params.set("recurrence", filters.recurrence);
  return `/money/transactions?${params}`;
}


export function moneyLedgerPage(value: string | null): number {
  if (!value || !/^[1-9]\d*$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) ? page : 1;
}

export function moneyLedgerPageHref(href: string, page: number): string {
  const url = new URL(href, "https://money.invalid");
  if (page > 1) url.searchParams.set("page", String(page));
  else url.searchParams.delete("page");
  return url.pathname + url.search + url.hash;
}

import { moneyHomeUrl, type MoneyHomeView } from "@/lib/money-home-url";
import type { BreadcrumbItem } from "@/components/ui/breadcrumb";
import { isAppSectionNavItemActive } from "@/lib/app-section-nav";
import {
  moneySectionPrimaryCta,
  type MoneySectionPrimaryCta,
} from "@/lib/money-section-primary-cta";

export type MoneyAppHeaderResolved = {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  cta: MoneySectionPrimaryCta | null;
};

const SECTION_TABS: Array<{
  href: string;
  label: string;
  exact: boolean;
}> = [
  { href: "/money", label: "Spending", exact: true },
  { href: "/money/settings", label: "Money settings", exact: true },
  { href: "/money/new", label: "Add transaction", exact: true },
  { href: "/money/transactions", label: "Transactions", exact: true },
  { href: "/money/accounts", label: "Accounts", exact: true },
  { href: "/money/categories", label: "Categories", exact: true },
  { href: "/money/insights", label: "Reports", exact: true },
  { href: "/money/bills", label: "Bills", exact: false },
  { href: "/money/savings", label: "Savings", exact: false },
  { href: "/money/import", label: "Import data", exact: false },
];

const SETTINGS_CHILDREN: Array<{ segment: string; label: string }> = [
  { segment: "accounts", label: "Accounts" },
  { segment: "categories", label: "Categories" },
  { segment: "merchants", label: "Merchants" },
  { segment: "tags", label: "Tags" },
  { segment: "rules", label: "Rules" },
  { segment: "budgets", label: "Budgets" },
  { segment: "recurrence", label: "Recurring transactions" },
  { segment: "recurrency", label: "Recurring transactions" },
];

function isTabActive(pathname: string, href: string, exact: boolean): boolean {
  return isAppSectionNavItemActive(pathname, href, exact);
}

function settingsChildLabel(pathname: string): string | null {
  if (!pathname.startsWith("/money/settings/")) return null;
  const rest = pathname.slice("/money/settings/".length).split("/")[0];
  if (!rest) return null;
  return SETTINGS_CHILDREN.find((c) => c.segment === rest)?.label ?? null;
}

/**
 * Pathname → page heading defaults (title, breadcrumbs, primary CTA).
 */
export function resolveMoneyAppHeader(
  pathname: string,
  view?: MoneyHomeView,
): MoneyAppHeaderResolved {
  const settingsLabel = settingsChildLabel(pathname);
  if (settingsLabel) {
    return {
      title: settingsLabel,
      breadcrumbs: [
        { label: "Settings", href: moneyHomeUrl("settings") },
        { label: settingsLabel },
      ],
      cta: null,
    };
  }

  if (pathname === "/money" && view) {
    const titles: Record<MoneyHomeView, string> = {
      accounts: "Accounts",
      categories: "Categories",
      transactions: "Transactions",
      reports: "Reports",
      settings: "Money settings",
      "quick-add": "Add transaction",
    };
    return { title: titles[view], breadcrumbs: [], cta: null };
  }

  if (pathname.startsWith("/money/transactions/")) {
    return {
      title: "Transaction",
      breadcrumbs: [{ label: "Transactions", href: "/money/transactions" }, { label: "Transaction" }],
      cta: null,
    };
  }

  const activeTab =
    SECTION_TABS.find(({ href, exact }) =>
      isTabActive(pathname, href, exact),
    ) ?? SECTION_TABS.find((t) => t.href === "/money");

  return {
    title: activeTab?.label ?? "Money",
    breadcrumbs: [],
    cta: moneySectionPrimaryCta(pathname),
  };
}

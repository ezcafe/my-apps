import type { MoneyOptionalSectionTabKey } from "@/lib/money-section-tab-visibility";
import type { MoneyHomeView } from "@/lib/money-home-url";

/** Product areas reachable from the in-page hamburger. */
export type AppSectionKey = "money" | "investments" | "loans" | "baby";

/** Task-oriented groups within an app (P&P long-nav mental model). */
export type AppNavGroup = "review" | "capture" | "browse" | "configure";

export type AppSectionTabIconId =
  | "new"
  | "analytics"
  | "spending"
  | "bills"
  | "savings"
  | "loans"
  | "investments"
  | "instruments"
  | "import"
  | "settings"
  | "baby"
  | "babyHome"
  | "babyInsights"
  | "babyActivities"
  | "babyFeed"
  | "babyPump"
  | "babySleep"
  | "babyDiaper"
  | "babyMeasure"
  | "babyVaccine"
  | "babySettings";

export type AppSectionNavItem = {
  href: string;
  label: string;
  icon: AppSectionTabIconId;
  exact: boolean;
  group: AppNavGroup;
  /** When set, item is hidden unless enabled in Money settings. */
  visibilityKey?: MoneyOptionalSectionTabKey;
};

export type AppSectionNavConfig = {
  label: string;
  homeHref: string;
  matchPrefix: string;
  items: AppSectionNavItem[];
};

export const APP_NAV_GROUP_LABELS: Record<AppNavGroup, string> = {
  review: "Review",
  capture: "Capture",
  browse: "Browse",
  configure: "Configure",
};

export const APP_NAV_GROUP_ORDER: AppNavGroup[] = [
  "browse",
  "review",
  "capture",
  "configure",
];

export const APP_SECTION_ORDER: AppSectionKey[] = [
  "money",
  "investments",
  "loans",
  "baby",
];

export const APP_SECTION_NAV: Record<AppSectionKey, AppSectionNavConfig> = {
  money: {
    label: "Money",
    homeHref: "/money",
    matchPrefix: "/money",
    items: [
      {
        href: "/money",
        label: "Spending",
        icon: "spending",
        exact: true,
        group: "browse",
      },
      { href: "/money/transactions", label: "Transactions", icon: "spending", exact: true, group: "browse" },
      { href: "/money/accounts", label: "Accounts", icon: "spending", exact: true, group: "browse" },
      { href: "/money/categories", label: "Categories", icon: "spending", exact: true, group: "browse" },
      { href: "/money/insights", label: "Reports", icon: "analytics", exact: true, group: "review" },
      { href: "/money/new", label: "Add transaction", icon: "new", exact: true, group: "capture" },
      { href: "/money/settings", label: "Settings", icon: "settings", exact: true, group: "configure" },
      {
        href: "/money/bills",
        label: "Bills",
        icon: "bills",
        exact: false,
        group: "browse",
        visibilityKey: "bills",
      },
      {
        href: "/money/savings",
        label: "Savings",
        icon: "savings",
        exact: false,
        group: "browse",
        visibilityKey: "savings",
      },
      {
        href: "/money/import",
        label: "Import",
        icon: "import",
        exact: false,
        group: "configure",
        visibilityKey: "import",
      },
    ],
  },
  investments: {
    label: "Investments",
    homeHref: "/investments",
    matchPrefix: "/investments",
    items: [
      {
        href: "/investments",
        label: "Investments",
        icon: "investments",
        exact: true,
        group: "browse",
      },
      {
        href: "/investments/insights",
        label: "Insights",
        icon: "analytics",
        exact: false,
        group: "review",
      },
      {
        href: "/investments/new",
        label: "Record activity",
        icon: "new",
        exact: false,
        group: "capture",
      },
      {
        href: "/investments/instruments",
        label: "Instruments",
        icon: "instruments",
        exact: false,
        group: "browse",
      },
      {
        href: "/investments/import",
        label: "Import",
        icon: "import",
        exact: false,
        group: "configure",
      },
      {
        href: "/investments/settings",
        label: "Settings",
        icon: "settings",
        exact: false,
        group: "configure",
      },
    ],
  },
  loans: {
    label: "Loans",
    homeHref: "/loans",
    matchPrefix: "/loans",
    items: [
      {
        href: "/loans",
        label: "Loans",
        icon: "loans",
        exact: true,
        group: "browse",
      },
      {
        href: "/loans/insights",
        label: "Insights",
        icon: "analytics",
        exact: false,
        group: "review",
      },
      {
        href: "/loans/new",
        label: "Create loan",
        icon: "new",
        exact: false,
        group: "capture",
      },
      {
        href: "/loans/settings",
        label: "Settings",
        icon: "settings",
        exact: false,
        group: "configure",
      },
    ],
  },
  baby: {
    label: "Baby Care",
    homeHref: "/baby",
    matchPrefix: "/baby",
    items: [
      {
        href: "/baby",
        label: "Home",
        icon: "babyHome",
        exact: true,
        group: "browse",
      },
      {
        href: "/baby/insights",
        label: "Insights",
        icon: "babyInsights",
        exact: false,
        group: "review",
      },
      {
        href: "/baby/activities",
        label: "Activities",
        icon: "babyActivities",
        exact: false,
        group: "review",
      },
      {
        href: "/baby/feed",
        label: "Log feed",
        icon: "babyFeed",
        exact: false,
        group: "capture",
      },
      {
        href: "/baby/pump",
        label: "Log pump",
        icon: "babyPump",
        exact: false,
        group: "capture",
      },
      {
        href: "/baby/sleep",
        label: "Log nap",
        icon: "babySleep",
        exact: false,
        group: "capture",
      },
      {
        href: "/baby/diaper",
        label: "Log diaper",
        icon: "babyDiaper",
        exact: false,
        group: "capture",
      },
      {
        href: "/baby/growth",
        label: "Log growth",
        icon: "babyMeasure",
        exact: false,
        group: "capture",
      },
      {
        href: "/baby/settings",
        label: "Settings",
        icon: "babySettings",
        exact: false,
        group: "configure",
      },
    ],
  },
};

/** Active app for context-first menu chrome, or `null` on Help / Settings. */
export function resolveAppSectionFromPath(pathname: string): AppSectionKey | null {
  if (pathname === "/investments" || pathname.startsWith("/investments/")) {
    return "investments";
  }
  if (pathname === "/loans" || pathname.startsWith("/loans/")) {
    return "loans";
  }
  if (pathname === "/baby" || pathname.startsWith("/baby/")) {
    return "baby";
  }
  if (pathname === "/money" || pathname.startsWith("/money/")) {
    return "money";
  }
  return null;
}

export function isAppSectionNavItemActive(
  pathname: string,
  href: string,
  exact: boolean,
  moneyHomeView?: MoneyHomeView,
): boolean {
  if (pathname === "/money" && href === "/money" && moneyHomeView !== undefined) {
    return false;
  }
  return exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function visibleAppSectionItems(
  app: AppSectionKey,
  isTabVisible: (key: MoneyOptionalSectionTabKey | undefined) => boolean,
): AppSectionNavItem[] {
  return APP_SECTION_NAV[app].items.filter(
    (item) =>
      item.visibilityKey == null || isTabVisible(item.visibilityKey),
  );
}

export function appSectionItemsByGroup(
  items: AppSectionNavItem[],
): Array<{ group: AppNavGroup; items: AppSectionNavItem[] }> {
  return APP_NAV_GROUP_ORDER.flatMap((group) => {
    const grouped = items.filter((item) => item.group === group);
    return grouped.length > 0 ? [{ group, items: grouped }] : [];
  });
}

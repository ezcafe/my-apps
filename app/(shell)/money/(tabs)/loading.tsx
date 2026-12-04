import { MoneyCommandCenterSkeleton } from "@/components/money-analytics-skeleton";

/** Money home resolves to the unified 2036 command center; match that layout while loading. */
export default function MoneyTabsLoading() {
  return <MoneyCommandCenterSkeleton />;
}

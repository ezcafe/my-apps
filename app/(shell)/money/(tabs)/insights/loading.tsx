import { MoneyWidgetReportsSkeleton } from "@/components/money-analytics-skeleton";
import { MONEY_CONTENT_PAGE } from "@/lib/money-content-layout";

export default function MoneyReportsLoading() {
  return <div className={MONEY_CONTENT_PAGE}><MoneyWidgetReportsSkeleton /></div>;
}

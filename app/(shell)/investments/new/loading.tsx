import { InvestmentOpenCloseFormSkeleton } from "@/components/money-dashboard-skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export default function Loading() {
  return (
    <div className={SHELL_FULL_SPAN}>
      <InvestmentOpenCloseFormSkeleton />
    </div>
  );
}

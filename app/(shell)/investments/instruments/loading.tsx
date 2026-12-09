import { InvestmentInstrumentsSkeleton } from "@/components/investment-instruments-skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

export default function Loading() {
  return (
    <div className={`${SHELL_FULL_SPAN} min-w-0`}>
      <InvestmentInstrumentsSkeleton />
    </div>
  );
}

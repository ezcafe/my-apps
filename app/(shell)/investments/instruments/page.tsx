import dynamic from "next/dynamic";
import { InvestmentInstrumentsSkeleton } from "@/components/investment-instruments-skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

function InstrumentsPageSkeleton() {
  return (
    <section className={`${SHELL_FULL_SPAN} w-full`}>
      <InvestmentInstrumentsSkeleton />
    </section>
  );
}

const InvestmentInstrumentsPageLazy = dynamic(
  () =>
    import("@/components/investment-instruments-page").then((mod) => ({
      default: mod.InvestmentInstrumentsPage,
    })),
  {
    loading: () => <InstrumentsPageSkeleton />,
  },
);

export default function InvestmentInstrumentsPage() {
  return <InvestmentInstrumentsPageLazy />;
}

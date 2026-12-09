import dynamic from "next/dynamic";
import Loading from "./loading";

const InvestmentInstrumentFormLazy = dynamic(
  () =>
    import("@/components/investment-instrument-form").then((mod) => ({
      default: mod.InvestmentInstrumentForm,
    })),
  { loading: () => <Loading /> },
);

export default function InvestmentInstrumentNewPage() {
  return (
    <InvestmentInstrumentFormLazy />
  );
}

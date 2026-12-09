import dynamic from "next/dynamic";
import { LoanFormSkeleton } from "@/components/loan-form-skeleton";

const LoanCreateFormLazy = dynamic(
  () =>
    import("@/components/loan-create-form").then((mod) => ({
      default: mod.LoanCreateForm,
    })),
  {
    loading: () => <LoanFormSkeleton />,
  },
);

export default function MoneyLoanNewPage() {
  return <LoanCreateFormLazy />;
}

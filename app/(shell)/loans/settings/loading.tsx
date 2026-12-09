import { FinanceSettingsSkeleton } from "@/components/finance-page-layout";

export default function Loading() {
  return <FinanceSettingsSkeleton label="Loading loans settings" rows={[2, 3]} />;
}

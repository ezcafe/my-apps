import { FinanceSettingsSkeleton } from "@/components/finance-page-layout";

export default function Loading() {
  return <FinanceSettingsSkeleton label="Loading investment settings" rows={[2, 2, 4]} />;
}

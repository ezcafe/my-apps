import { MoneyStatementDetail } from "@/components/money-statement-detail";
import { moneyDetailReturn } from "@/lib/money-statement";

export default async function MoneyTransactionPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, { returnTo }] = await Promise.all([params, searchParams]);
  return <MoneyStatementDetail id={id} returnTo={moneyDetailReturn(typeof returnTo === "string" ? returnTo : undefined)} />;
}

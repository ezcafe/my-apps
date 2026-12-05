import { redirect } from "next/navigation";
import { moneyHomeUrl } from "@/lib/money-home-url";

export default async function LegacyMoneyTransactionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  redirect(moneyHomeUrl("transactions", { edit: id, returnTo: search.returnTo }));
}

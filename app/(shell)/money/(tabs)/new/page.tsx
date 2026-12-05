import { redirect } from "next/navigation";
import { moneyHomeUrl } from "@/lib/money-home-url";

export default async function LegacyMoneyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  redirect(moneyHomeUrl("quick-add", await searchParams));
}

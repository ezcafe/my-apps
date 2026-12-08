import MoneyPage from "../page";

export default async function TransactionsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <MoneyPage searchParams={searchParams.then((search) => ({ ...search, view: "transactions" }))} />;
}

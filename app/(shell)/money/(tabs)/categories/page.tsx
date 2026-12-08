import MoneyPage from "../page";

export default function Page({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <MoneyPage searchParams={searchParams.then((search) => ({ ...search, view: "categories" }))} />;
}

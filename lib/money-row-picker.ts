import { foldDiacritics } from "@/lib/money-nl-parser";
import { topUsageItems, type UsageRankedItem } from "@/lib/money-usage-quick-pick";

export type MoneyPickerKind = "category" | "account" | "merchant" | "option";

export type MoneyPickerRow = UsageRankedItem & {
  group?: string;
  detail?: string;
};

export function moneyPickerGroups(
  rows: readonly MoneyPickerRow[],
  selectedId: string,
  query: string,
  kind: MoneyPickerKind,
  recentIds: readonly string[] = [],
): { label?: string; items: MoneyPickerRow[] }[] {
  const available = new Map(rows.map((row) => [row.id, row]));
  const groups: { label?: string; items: MoneyPickerRow[] }[] = [];
  const take = (ids: string[], label?: string) => {
    const items = ids.flatMap((id) => {
      const row = available.get(id);
      available.delete(id);
      return row ? [row] : [];
    });
    if (items.length) groups.push({ label, items });
  };

  take([""]);
  const term = foldDiacritics(query.trim()).toLowerCase();
  if (term) {
    take([...available.values()]
      .filter((row) => foldDiacritics(`${row.label} ${row.group ?? ""}`).toLowerCase().includes(term))
      .map((row) => row.id));
    return groups;
  }

  if (kind === "account") take([selectedId], "Selected");
  else {
    const recent = [...new Set(recentIds)].filter((id) => available.has(id)).slice(0, 3);
    take(recent, "Recent");
    const frequent = topUsageItems([...available.values()].filter((row) => (row.usageCount ?? 0) > 0), 3 - recent.length);
    take(frequent.map((row) => row.id), "Frequently used");
  }

  const byLabel = new Map<string, string[]>();
  for (const row of available.values()) {
    const label = row.group ?? ({ account: "Accounts", category: "Categories", merchant: "Merchants", option: "Options" }[kind]);
    const ids = byLabel.get(label) ?? [];
    ids.push(row.id);
    byLabel.set(label, ids);
  }
  for (const [label, ids] of byLabel) take(ids, label);
  return groups;
}

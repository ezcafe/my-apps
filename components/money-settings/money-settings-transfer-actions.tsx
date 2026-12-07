import Link from "next/link";
import { moneyCompactChipCls } from "@/lib/money-quick-pick-chip-cls";

export function MoneySettingsTransferActions({
  importHref,
  exportHref,
}: {
  importHref: string;
  exportHref: string;
}) {
  const actionClass = moneyCompactChipCls(false);

  return (
    <div className="mb-4 flex flex-wrap gap-2">
      <Link href={importHref} className={actionClass}>
        Import from CSV
      </Link>
      <a href={exportHref} download className={actionClass}>
        Export
      </a>
    </div>
  );
}

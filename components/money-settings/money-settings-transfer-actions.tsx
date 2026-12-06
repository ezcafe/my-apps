import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";

export function MoneySettingsTransferActions({
  importHref,
  exportHref,
}: {
  importHref: string;
  exportHref: string;
}) {
  const actionClass = buttonClassName({
    variant: "secondary",
    size: "sm",
    className: "rounded-[var(--radius-sm)]",
  });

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

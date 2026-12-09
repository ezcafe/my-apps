import { Checkbox } from "@/components/ui/checkbox";

export function MoneyMoreCheckbox({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <Checkbox
      checked={checked}
      onChange={onChange}
      ariaLabel={label}
      className="w-full items-center justify-start gap-3 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-2.5 transition-colors hover:bg-muted-surface"
      markerClassName="shrink-0 rounded-[var(--radius-sm)]"
    >
      <span className="min-w-0 text-sm">
        <span className="block font-medium text-foreground">{label}</span>
        <span className="block text-muted">{description}</span>
      </span>
    </Checkbox>
  );
}

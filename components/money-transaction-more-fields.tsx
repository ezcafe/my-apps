import type { ReactNode } from "react";
import { MoneyRowPicker, type MoneyRowPickerProps } from "@/components/money-row-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

export function MoneyTransactionMoreFields({
  merchantPicker,
  tags,
  notes,
  hideNotes = false,
  onNotesChange,
  excluded,
  onExcludedChange,
  children,
}: {
  merchantPicker: Omit<MoneyRowPickerProps, "kind" | "label" | "compact" | "appearance">;
  tags: ReactNode;
  notes: string;
  hideNotes?: boolean;
  onNotesChange: (notes: string) => void;
  excluded: boolean;
  onExcludedChange: (excluded: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className="grid gap-4 p-3">
      <Field group label="Merchant">
        <MoneyRowPicker {...merchantPicker} kind="merchant" label="Merchant" appearance="filter" alwaysSearch />
      </Field>
      {tags}
      {!hideNotes ? <Field label="Notes">
        <Textarea rows={3} value={notes} onChange={(event) => onNotesChange(event.target.value)} />
      </Field> : null}
      <Checkbox
        checked={excluded}
        onChange={() => onExcludedChange(!excluded)}
        ariaLabel="Exclude from Analytics and budget"
        className="w-full items-center justify-start gap-3 rounded-[var(--radius-sm)] border border-border bg-background px-3 py-2.5 transition-colors hover:bg-muted-surface"
        markerClassName="shrink-0 rounded-[var(--radius-sm)]"
      >
        <span className="min-w-0 text-sm">
          <span className="block font-medium text-foreground">Exclude from Analytics and budget</span>
          <span className="block text-muted">Still updates account balance. Hidden from analytics charts and budget spend.</span>
        </span>
      </Checkbox>
      {children}
    </div>
  );
}

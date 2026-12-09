import type { ReactNode } from "react";
import { MoneyRowPicker, type MoneyRowPickerProps } from "@/components/money-row-picker";
import { MoneyMoreCheckbox } from "@/components/money-more-checkbox";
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
      <MoneyMoreCheckbox
        checked={excluded}
        onChange={() => onExcludedChange(!excluded)}
        label="Exclude from Analytics and budget"
        description="Still updates account balance. Hidden from analytics charts and budget spend."
      />
      {children}
    </div>
  );
}

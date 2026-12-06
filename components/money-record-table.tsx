import type { ComponentProps } from "react";
import { Table } from "@/components/ui/table";
import { cn } from "@/lib/cn";

/** Data tables use the same surface, muted headers, and row rhythm as Money widget lists. */
export function MoneyRecordTable({ className, ...props }: ComponentProps<typeof Table>) {
  return (
    <Table
      className={cn(
        "bg-surface [&_table]:text-sm [&_th]:border-b [&_th]:border-border [&_th]:py-2 [&_th]:text-sm [&_th]:font-semibold [&_th]:text-foreground",
        "[&_tbody_tr:hover]:bg-background",
        className,
      )}
      {...props}
    />
  );
}

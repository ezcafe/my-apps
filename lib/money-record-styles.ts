/** Shared section and row treatments used by Money widgets, settings, and imports. */
export const MONEY_RECORD_SURFACE =
  "overflow-clip rounded-[var(--radius-md)] border border-border bg-surface";
export const MONEY_RECORD_LIST = "divide-y divide-border";
export const MONEY_RECORD_HEADER =
  "border-b border-border bg-muted-surface px-4 py-2 text-sm font-semibold text-foreground";
export const MONEY_RECORD_ROW = "px-4 py-3";
export const MONEY_RECORD_HOVER = "transition-colors hover:bg-background";
export const MONEY_FILE_INPUT =
  "cursor-pointer file:mr-3 file:cursor-pointer file:rounded-[var(--radius-sm)] file:border-0 file:bg-muted-surface file:px-2.5 file:py-1 file:text-sm file:font-medium file:text-foreground";

export function moneySummaryAmountColors(netMinor: number) {
  return {
    income: "text-signal-surplus",
    expense: "text-signal-debt",
    net: netMinor >= 0 ? "text-signal-surplus" : "text-signal-debt",
  };
}

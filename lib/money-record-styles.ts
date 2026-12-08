/** Shared section and row treatments used by Money widgets, settings, and imports. */
export const MONEY_RECORD_SURFACE =
  "min-w-0 border-y border-border";
export const MONEY_RECORD_LIST = "divide-y divide-border";
export const MONEY_RECORD_HEADER =
  "border-b border-border py-3 text-sm font-medium text-foreground";
export const MONEY_RECORD_ROW = "px-2 py-3";
export const MONEY_RECORD_HOVER = "transition-colors hover:bg-muted-surface";
export const MONEY_FILE_INPUT =
  "cursor-pointer file:mr-3 file:cursor-pointer file:rounded-[var(--radius-sm)] file:border-0 file:bg-muted-surface file:px-2.5 file:py-1 file:text-sm file:font-medium file:text-foreground";

export function moneySummaryAmountColors(netMinor: number) {
  return {
    income: "text-signal-surplus",
    expense: "text-signal-debt",
    net: netMinor >= 0 ? "text-signal-surplus" : "text-signal-debt",
  };
}

export function MoneyWidgetFiltersButton({
  expanded,
  onToggle,
  count = 0,
}: {
  expanded: boolean;
  onToggle: () => void;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className="fx-press inline-flex h-9 w-44 shrink-0 items-center justify-between gap-2 whitespace-nowrap rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted-surface focus-visible:outline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span>Filters &amp; actions</span>
      {count > 0 ? (
        <span className="rounded-[var(--radius-sm)] bg-accent/15 px-1.5 py-0.5 text-sm font-medium text-accent">{count}</span>
      ) : null}
    </button>
  );
}

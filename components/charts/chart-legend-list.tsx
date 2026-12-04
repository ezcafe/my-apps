"use client";

import { cn } from "@/lib/cn";

export type ChartLegendItem = {
  key: string;
  label: string;
  color: string;
  valueText: string;
};

export function ChartLegendList({
  items,
  hiddenKeys,
  onToggle,
  hoveredKey,
  onHover,
  className,
  showValues = true,
  orientation = "vertical",
}: {
  items: ChartLegendItem[];
  hiddenKeys: Set<string>;
  onToggle: (key: string) => void;
  hoveredKey?: string | null;
  onHover?: (key: string | null) => void;
  className?: string;
  /** When false, render labels only (no amounts column). */
  showValues?: boolean;
  orientation?: "vertical" | "horizontal";
}) {
  const isHorizontal = orientation === "horizontal";
  return (
    <ul
      className={cn(
        "analytics-chart-legend m-0 list-none p-0 text-muted",
        isHorizontal && "flex flex-wrap items-center gap-x-4 gap-y-1.5",
        className,
      )}
    >
      {items.map((item) => {
        const hidden = hiddenKeys.has(item.key);
        const hovered = hoveredKey === item.key;
        return (
          <li key={item.key}>
            <button
              type="button"
              className={cn(
                "flex gap-2 rounded-[var(--radius-sm)] px-1.5 py-0.5 text-left text-sm transition-[opacity,background-color] duration-150 fx-press",
                isHorizontal ? "w-auto items-center" : "w-full",
                showValues ? "justify-between" : "justify-start",
                hidden && "opacity-40",
                hovered && !hidden && "bg-muted-surface",
              )}
              aria-pressed={!hidden}
              aria-label={
                hidden
                  ? `Show ${item.label} in chart`
                  : `Hide ${item.label} from chart`
              }
              onClick={() => onToggle(item.key)}
              onMouseEnter={() => onHover?.(item.key)}
              onMouseLeave={() => onHover?.(null)}
              onFocus={() => onHover?.(item.key)}
              onBlur={() => onHover?.(null)}
            >
              <span
                className={cn(
                  "flex min-w-0 items-center gap-2 truncate",
                  hidden && "line-through",
                )}
              >
                <span
                  className="inline-block size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden
                />
                <span className="truncate">{item.label}</span>
              </span>
              {showValues ? (
                <span
                  className={cn("shrink-0 tabular-nums", hidden && "line-through")}
                >
                  {item.valueText}
                </span>
              ) : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

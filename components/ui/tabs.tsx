"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { TAB_CONTROL_LAYOUT, TAB_LIST_LAYOUT } from "@/components/ui/tab-list-skeleton";
import { cn } from "@/lib/cn";

type TabItem = { id: string; label: ReactNode };

export function Tabs({
  label,
  items,
  value,
  onChange,
  renderPanel,
  className,
  panelClassName,
}: {
  label: string;
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  renderPanel: (id: string) => ReactNode;
  className?: string;
  panelClassName?: string;
}) {
  const groupId = useId();

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number;
    switch (event.key) {
      case "ArrowLeft":
        nextIndex = (index - 1 + items.length) % items.length;
        break;
      case "ArrowRight":
        nextIndex = (index + 1) % items.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
    onChange(items[nextIndex].id);
  }

  return (
    <>
      <div role="tablist" aria-label={label} className={cn(TAB_LIST_LAYOUT, className)}>
        {items.map((item, index) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${groupId}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${groupId}-panel-${index}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => moveTab(event, index)}
              className={cn(
                TAB_CONTROL_LAYOUT,
                "cursor-pointer border-transparent text-muted transition-colors duration-200 hover:text-foreground aria-selected:border-current aria-selected:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item, index) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${groupId}-panel-${index}`}
          aria-labelledby={`${groupId}-tab-${index}`}
          hidden={item.id !== value}
          tabIndex={0}
          className={cn("focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", panelClassName)}
        >
          {item.id === value ? renderPanel(item.id) : null}
        </div>
      ))}
    </>
  );
}

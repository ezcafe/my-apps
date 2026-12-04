import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Hairline pill toolbar for analytics and ledger filter controls. */
export function MoneyFilterToolbar({
  children,
  "aria-label": ariaLabel = "Filter controls",
  className,
}: {
  children: ReactNode;
  "aria-label"?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        // Keep flex on the same node as any `hidden @md:flex` visibility — `@md:block` would
        // override flex and stack filter pills vertically.
        "flex w-full min-w-0 flex-wrap items-center gap-2",
        className,
      )}
      role="toolbar"
      aria-label={ariaLabel}
    >
      {children}
    </div>
  );
}

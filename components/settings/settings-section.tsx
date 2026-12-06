import { MONEY_RECORD_HEADER } from "@/lib/money-record-styles";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AboutDisclosure } from "@/components/ui/about-disclosure";

/**
 * Shared settings chrome. Compose form controls from `components/ui/*`
 * (Field, Input, Select, Button) — do not reinvent inputs or buttons.
 * Children must not wrap content in another bordered+shadowed card;
 * use divide-y lists or flat bg-background inset rows with --radius-sm.
 * See `docs/DESIGN_GUIDE.md`.
 * Nested settings routes use layout PageHeading breadcrumbs — no in-body back link.
 */

/** Application-style section heading (Tailwind Plus “section headings” pattern). */
export function SettingsSubsectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="border-b border-border/80 pb-3">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold leading-6 text-foreground">
          {title}
        </h3>
        <AboutDisclosure label={`About ${title}`}>
          <p>{description}</p>
        </AboutDisclosure>
      </div>
    </div>
  );
}

/** Flat section on the page background — heading + content, no Card chrome. */
export function SettingsSection({
  id,
  title,
  description,
  children,
  size = "lg",
  variant,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  size?: "md" | "lg" | "xl";
  variant?: "money";
}) {
  return (
    <section id={id} className="scroll-mt-20 fx-fade-in space-y-4">
      <div className={variant === "money" ? cn(MONEY_RECORD_HEADER, "rounded-t-[var(--radius-sm)]") : "border-b border-border/70 pb-3"}>
        <h2
          className={cn(
            "font-display font-semibold tracking-tight text-foreground",
            variant === "money" && "text-sm leading-5",
            variant !== "money" && size === "xl" && "text-[clamp(1.5rem,3cqi,1.875rem)] leading-8",
            variant !== "money" && size === "lg" && "text-[clamp(1.25rem,2.5cqi,1.5rem)] leading-7",
            variant !== "money" && size === "md" && "text-[clamp(1.125rem,2cqi,1.25rem)] leading-6",
          )}
        >
          {title}
        </h2>
        {description != null && description !== "" ? (
          <div className="mt-1 text-sm text-muted leading-relaxed">
            {typeof description === "string" ? <p>{description}</p> : description}
          </div>
        ) : null}
      </div>
      <div className="pt-1">{children}</div>
    </section>
  );
}

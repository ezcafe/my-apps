import type { ReactNode } from "react";
import { AboutDisclosure } from "@/components/ui/about-disclosure";
import {
  Breadcrumb,
  type BreadcrumbItem,
} from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

const HEADING_FRAME = "relative z-40 flex flex-col gap-2 border-b border-border pb-5";
const HEADING_ROW = "grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,50%)_minmax(0,1fr)] items-center gap-x-2";
const HEADING_LEADING = "col-start-1 row-start-1 min-w-0 justify-self-start";
const HEADING_TITLE_GROUP = "col-start-2 row-start-1 flex min-w-0 items-center justify-center gap-1.5 text-center";
const HEADING_ACTIONS = "col-start-3 row-start-1 flex min-w-0 flex-wrap items-center justify-end gap-2 [&>*]:max-w-full [&>*]:whitespace-normal";

/** Application page heading with optional navigation, details and actions. */
export function PageHeading({
  title,
  description,
  meta,
  leading,
  actions,
  breadcrumbs,
  className,
}: {
  title: string;
  /** AboutDisclosure body (info icon beside the title). */
  description?: ReactNode;
  /** Optional subtitle under the title row. */
  meta?: ReactNode;
  /** Optional control before the title (e.g. Money menu). */
  leading?: ReactNode;
  actions?: ReactNode;
  /** Breadcrumbs above the title when nested. */
  breadcrumbs?: BreadcrumbItem[];
  className?: string;
}) {
  const hasCrumbs = breadcrumbs != null && breadcrumbs.length > 0;

  return (
    <header className={cn(HEADING_FRAME, className)}>
      {hasCrumbs ? <Breadcrumb items={breadcrumbs} /> : null}

      <div className={HEADING_ROW}>
        {leading ? <div className={HEADING_LEADING}>{leading}</div> : null}
        <div className={HEADING_TITLE_GROUP}>
          <h1 className="min-w-0 [overflow-wrap:anywhere] font-display text-2xl font-semibold tracking-tight text-foreground @xl:text-3xl">
            {title}
          </h1>
          {description ? (
            <AboutDisclosure label={`About ${title}`}>
              {typeof description === "string" ? <p>{description}</p> : description}
            </AboutDisclosure>
          ) : null}
        </div>
        {actions ? <div className={HEADING_ACTIONS}>{actions}</div> : null}
      </div>

      {meta ? (
        <div className="max-w-3xl text-sm leading-6 text-muted">{meta}</div>
      ) : null}
    </header>
  );
}

export function PageHeadingSkeleton({
  className,
  showTitle = true,
}: {
  className?: string;
  showTitle?: boolean;
}) {
  return (
    <div className={cn(HEADING_FRAME, className)} aria-hidden>
      <div className={HEADING_ROW}>
        <div className={HEADING_LEADING}>
          <Skeleton className="size-11 rounded-[var(--radius-md)]" />
        </div>
        <div className={HEADING_TITLE_GROUP}>
          {showTitle ? (
            <Skeleton className="h-8 w-48 min-w-0 max-w-full rounded-[var(--radius-sm)] @xl:h-9" />
          ) : null}
        </div>
        <div className={HEADING_ACTIONS}>
          <Skeleton className="size-11 rounded-[var(--radius-md)] @xl:w-32" />
        </div>
      </div>
    </div>
  );
}

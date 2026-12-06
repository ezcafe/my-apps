import { SHELL_FULL_SPAN } from "@/lib/shell-layout";

/** Use the dashboard width and surface treatment for Money pages and their loading states. */
export const MONEY_CONTENT_PAGE =
  `${SHELL_FULL_SPAN} money-foldable-safe @container mx-auto w-full min-w-0 max-w-4xl rounded-[var(--radius-md)] border border-border bg-surface p-[clamp(1rem,3vw,2rem)] shadow-[var(--shadow-sm)]`;

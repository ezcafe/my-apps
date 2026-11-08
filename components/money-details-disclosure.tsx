"use client";

import { useLayoutEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { AnalyticsStatCardId } from "@/components/analytics-stats";
import { useHeaderActionsSetter } from "@/components/app-header-override";
import { Button } from "@/components/ui/button";

/** Session-only details flag; remount always starts off. */
export function useMoneyDetailsDisclosure(initial = false) {
  return useState(initial);
}

/**
 * Registers {@link MoneyDetailsToggle} into Money page-header actions.
 * Clears on unmount so the control does not linger after leave.
 */
export function useMoneyDetailsHeaderActions(
  showDetails: boolean,
  setShowDetails: Dispatch<SetStateAction<boolean>>,
  enabled = true,
): void {
  const setActions = useHeaderActionsSetter();

  useLayoutEffect(() => {
    if (!setActions) return;
    if (!enabled) {
      setActions(null);
      return () => setActions(null);
    }
    setActions(
      <MoneyDetailsToggle
        showDetails={showDetails}
        onToggle={() => setShowDetails((v) => !v)}
      />,
    );
    return () => setActions(null);
  }, [setActions, showDetails, setShowDetails, enabled]);
}

/** Drop Savings KPI when details are off; restore full order when on. */
export function moneyDetailsStatCardOrder(
  order: readonly AnalyticsStatCardId[],
  showDetails: boolean,
): AnalyticsStatCardId[] {
  if (showDetails) return [...order];
  return order.filter((id) => id !== "savings");
}

export function MoneyDetailsToggle({
  showDetails,
  onToggle,
  className,
}: {
  showDetails: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onToggle}
        aria-pressed={showDetails}
      >
        {showDetails ? "Hide more information" : "Show more information"}
      </Button>
    </div>
  );
}

"use client";

import { Suspense, type ReactNode } from "react";
import {
  HydrationBoundary,
  type DehydratedState,
} from "@tanstack/react-query";
import { AppHeaderOverrideProvider } from "@/components/app-header-override";
import { FinancePageFrame } from "@/components/finance-page-frame";
import { GraphQLMoneyProvider } from "@/components/graphql-money-provider";
import { MoneySectionChromeSkeleton, MoneySectionTabs } from "@/components/money-section-tabs";
import { MoneyWorkspaceProvider } from "@/components/money-workspace-provider";

/** Query client + Money tab chrome. Bootstrap hydrates inside {@link MoneyHydratedWorkspace}. */
export function MoneyRouteChrome({ children }: { children: ReactNode }) {
  return (
    <GraphQLMoneyProvider>
      <AppHeaderOverrideProvider>
        <FinancePageFrame>
          <Suspense fallback={<MoneySectionChromeSkeleton />}>
            <MoneySectionTabs />
          </Suspense>
          {children}
        </FinancePageFrame>
      </AppHeaderOverrideProvider>
    </GraphQLMoneyProvider>
  );
}

/** Hydrated bootstrap above MoneyWorkspaceProvider. */
export function MoneyHydratedWorkspace({
  children,
  dehydratedState,
}: {
  children: ReactNode;
  dehydratedState?: DehydratedState;
}) {
  return (
    <HydrationBoundary state={dehydratedState}>
      <MoneyWorkspaceProvider>{children}</MoneyWorkspaceProvider>
    </HydrationBoundary>
  );
}

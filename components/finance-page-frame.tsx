import type { ReactNode } from "react";

export function FinancePageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="shell-main">
      <div className="@container mx-auto grid w-full min-w-0 max-w-4xl grid-cols-2 gap-x-2 gap-y-6 md:grid-cols-6 md:gap-x-4 lg:grid-cols-12 lg:gap-x-6">
        {children}
      </div>
    </div>
  );
}

"use client";

import { queryErrorMessage } from "@/lib/user-facing-error";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useSetAppHeader } from "@/components/app-header-override";
import { LoanCreateForm } from "@/components/loan-create-form";
import {
  LoansWorkspaceProvider,
  useLoansWorkspace,
} from "@/components/loans-workspace-provider";
import { Alert } from "@/components/ui/alert";
import { buttonClassName } from "@/components/ui/button";
import { LoanFormSkeleton } from "@/components/loan-form-skeleton";
import { SHELL_FULL_SPAN } from "@/lib/shell-layout";
import { loanDetailQueryOptions } from "@/lib/loans-query-options";

function LoanEditHeaderSync({
  loanId,
  loanName,
}: {
  loanId: string;
  loanName: string;
}) {
  useSetAppHeader({
    title: "Edit loan",
    meta: "Update terms. Unpaid installments are recalculated; paid payments stay as recorded.",
    breadcrumbs: [
      { label: "Loans", href: "/loans" },
      { label: loanName, href: `/loans/${loanId}` },
      { label: "Edit loan" },
    ],
    cta: null,
  });
  return null;
}

function LoanEditInner({ loanId }: { loanId: string }) {
  const { workspaceReady } = useLoansWorkspace();
  const detailQuery = useQuery({
    ...loanDetailQueryOptions(loanId),
    enabled: workspaceReady,
  });
  const loan = detailQuery.data;

  if (detailQuery.isLoading || !workspaceReady) {
    return <LoanFormSkeleton edit />;
  }

  if (detailQuery.isError || !loan) {
    return (
      <div className={SHELL_FULL_SPAN}>
        <Alert
          variant="error"
          title="Couldn’t load loan"
          description={
            queryErrorMessage(detailQuery.error) ?? "Loan not found"
          }
        />
        <Link
          href="/loans"
          className={buttonClassName({
            variant: "secondary",
            size: "md",
            className: "mt-4",
          })}
        >
          Back to loans
        </Link>
      </div>
    );
  }

  if (loan.status === "cancelled") {
    return (
      <div className={SHELL_FULL_SPAN}>
        <Alert
          variant="warning"
          title="This loan was deleted"
          description="Cancelled loans cannot be edited."
        />
        <Link
          href="/loans"
          className={buttonClassName({
            variant: "secondary",
            size: "md",
            className: "mt-4",
          })}
        >
          Back to loans
        </Link>
      </div>
    );
  }

  return (
    <>
      <LoanEditHeaderSync loanId={loan.id} loanName={loan.name} />
      <LoanCreateForm mode="edit" initial={loan} />
    </>
  );
}

export function LoanEditPage({ loanId }: { loanId: string }) {
  return (
    <LoansWorkspaceProvider>
      <LoanEditInner loanId={loanId} />
    </LoansWorkspaceProvider>
  );
}

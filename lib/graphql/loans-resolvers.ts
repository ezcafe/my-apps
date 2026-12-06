import { GraphQLError } from "graphql";
import { runInWorkspace } from "@/db";
import { fetchLoansBootstrapSafe } from "@/lib/loans-services/bootstrap";
import { listDueInstallments } from "@/lib/loans-services/due";
import {
  cancelLoan,
  createLoan,
  getLoanDetail,
  listLoans,
  loansInsightsAtf,
  loansInsightsMore,
  updateLoan,
} from "@/lib/loans-services/loans";
import { listLoansInstallments } from "@/lib/loans-services/installments-list";
import {
  markLoanInstallmentPaid,
  payLoanInstallmentWithTransaction,
} from "@/lib/loans-services/pay";
import {
  deleteLoanPushSubscription,
  saveLoanPushSubscription,
} from "@/lib/loans-services/push";
import {
  requireLoansWorkspace,
  requireLoansWriteWorkspace,
  type LoansGraphQLContext,
} from "@/lib/graphql/loans-context";
import { requireBootstrapSession, requireSessionAuth } from "@/lib/graphql/context";
import { mapServiceError } from "@/lib/graphql/map-service-error";

function gqlErr(message: string, code: string): never {
  throw new GraphQLError(message, { extensions: { code } });
}

export const loansResolvers = {
  Query: {
    loansBootstrap: async (_: unknown, __: unknown, ctx: LoansGraphQLContext) => {
      const userSub = requireBootstrapSession(ctx);
      const result = await fetchLoansBootstrapSafe(userSub);
      if (!result.ok) {
        if (result.code === "db_unavailable") {
          gqlErr(result.message, "DB_UNAVAILABLE");
        }
        gqlErr(result.message, "WORKSPACE_ERROR");
      }
      return result.data;
    },
    loans: async (_: unknown, __: unknown, ctx: LoansGraphQLContext) => {
      const { workspaceId } = requireLoansWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          listLoans({ userSub: ctx.userSub!, workspaceId }),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loan: async (
      _: unknown,
      args: { id: string },
      ctx: LoansGraphQLContext,
    ) => {
      const { workspaceId } = requireLoansWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          getLoanDetail({ userSub: ctx.userSub!, workspaceId }, args.id),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loansInsightsAtf: async (
      _: unknown,
      args: { from: string; to: string },
      ctx: LoansGraphQLContext,
    ) => {
      const { workspaceId } = requireLoansWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          loansInsightsAtf({ userSub: ctx.userSub!, workspaceId }, args.from, args.to),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loansInsightsMore: async (
      _: unknown,
      args: { from: string; to: string },
      ctx: LoansGraphQLContext,
    ) => {
      const { workspaceId } = requireLoansWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          loansInsightsMore({ userSub: ctx.userSub!, workspaceId }, args.from, args.to),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loansDueInstallments: async (
      _: unknown,
      __: unknown,
      ctx: LoansGraphQLContext,
    ) => {
      const { workspaceId } = requireLoansWorkspace(ctx);
      return runInWorkspace(workspaceId, () =>
        listDueInstallments(workspaceId),
      );
    },
    loansInstallments: async (
      _: unknown,
      args: { query?: Record<string, unknown> | null },
      ctx: LoansGraphQLContext,
    ) => {
      const { workspaceId } = requireLoansWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          listLoansInstallments(workspaceId, args.query ?? {}),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
  },
  Mutation: {
    loanCreate: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: LoansGraphQLContext,
    ) => {
      const { userSub, workspaceId } = requireLoansWriteWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          createLoan(
            { userSub, workspaceId },
            args.input,
            (args.input.moneyWorkspaceId as string | undefined) ?? null,
          ),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loanUpdate: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: LoansGraphQLContext,
    ) => {
      const { userSub, workspaceId } = requireLoansWriteWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          updateLoan(
            { userSub, workspaceId },
            args.input,
            (args.input.moneyWorkspaceId as string | undefined) ?? null,
          ),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loanCancel: async (
      _: unknown,
      args: { id: string },
      ctx: LoansGraphQLContext,
    ) => {
      const { userSub, workspaceId } = requireLoansWriteWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          cancelLoan({ userSub, workspaceId }, args.id),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loanInstallmentMarkPaid: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: LoansGraphQLContext,
    ) => {
      const { userSub, workspaceId } = requireLoansWriteWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          markLoanInstallmentPaid({ userSub, workspaceId }, args.input),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loanInstallmentPayWithTransaction: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: LoansGraphQLContext,
    ) => {
      const { userSub, workspaceId } = requireLoansWriteWorkspace(ctx);
      try {
        return await runInWorkspace(workspaceId, () =>
          payLoanInstallmentWithTransaction({ userSub, workspaceId }, args.input),
        );
      } catch (e) {
        mapServiceError(e);
      }
    },
    loanPushSubscriptionSave: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: LoansGraphQLContext,
    ) => {
      const userSub = requireSessionAuth(ctx);
      try {
        return await saveLoanPushSubscription(userSub, args.input);
      } catch (e) {
        mapServiceError(e, ctx.requestId);
      }
    },
    loanPushSubscriptionDelete: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: LoansGraphQLContext,
    ) => {
      const userSub = requireSessionAuth(ctx);
      try {
        return await deleteLoanPushSubscription(userSub, args.input);
      } catch (e) {
        mapServiceError(e, ctx.requestId);
      }
    },
  },
};

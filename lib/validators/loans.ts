import { isLoanPushEndpointAllowed } from "@/lib/loan-push-endpoint";
import { z } from "zod";

const loanTermsFields = {
  name: z.string().trim().min(1).max(200),
  principalMinor: z.number().int().positive(),
  annualRateBps: z.number().int().min(0).max(100_000),
  termMonths: z.number().int().min(1).max(600),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDayOfMonth: z.number().int().min(1).max(28),
  initialRateMonths: z.number().int().min(1).max(600).optional().nullable(),
  rateAfterInitialBps: z.number().int().min(0).max(100_000).optional().nullable(),
  paymentAfterRateChangeMinor: z.number().int().positive().optional().nullable(),
  collateralValueMinor: z.number().int().positive().optional().nullable(),
  moneyAccountId: z.string().uuid().optional().nullable(),
  moneyCategoryId: z.string().uuid().optional().nullable(),
};

function refinePartialRatePeriod(
  data: {
    termMonths: number;
    initialRateMonths?: number | null;
    rateAfterInitialBps?: number | null;
  },
  ctx: z.RefinementCtx,
) {
  const hasPartialRatePeriod =
    data.initialRateMonths != null &&
    data.initialRateMonths > 0 &&
    data.initialRateMonths < data.termMonths;
  if (hasPartialRatePeriod && data.rateAfterInitialBps == null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        "Rate after initial period is required when the initial rate period is shorter than the loan term",
      path: ["rateAfterInitialBps"],
    });
  }
}

export const loanCreateSchema = z
  .object({
    ...loanTermsFields,
    paymentMinor: z.number().int().positive().optional(),
    autoMarkPastDuePaid: z.boolean().optional().default(false),
    autoMarkPastDueWithoutTransaction: z.boolean().optional().default(true),
  })
  .superRefine(refinePartialRatePeriod);

export const loanUpdateSchema = z
  .object({
    id: z.string().uuid(),
    ...loanTermsFields,
    paymentMinor: z.number().int().positive().optional().nullable(),
  })
  .superRefine(refinePartialRatePeriod);

export const loanInstallmentMarkPaidSchema = z.object({
  scheduleInstallmentId: z.string().uuid(),
});

export const loanInstallmentPayWithTransactionSchema = z.object({
  scheduleInstallmentId: z.string().uuid(),
  moneyWorkspaceId: z.string().uuid().optional(),
  accountId: z.string().uuid(),
  categoryId: z.string().uuid().optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
  occurredAt: z.string().optional().nullable(),
  amountMinor: z.number().int().positive().optional(),
});

export const loanPushSubscriptionSaveSchema = z.object({
  endpoint: z.string().url().refine(isLoanPushEndpointAllowed, "Unsupported push provider"),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
});

export const loanPushSubscriptionDeleteSchema = z.object({
  endpoint: z.string().url(),
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const loansInstallmentsQuerySchema = z
  .object({
    loanId: z.string().uuid().optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    status: z.enum(["pending", "paid", "skipped"]).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
    cursor: z.string().uuid().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.from && data.to && data.from > data.to) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "from must be on or before to",
        path: ["from"],
      });
    }
  });

export type LoansInstallmentsQueryInput = z.infer<
  typeof loansInstallmentsQuerySchema
>;

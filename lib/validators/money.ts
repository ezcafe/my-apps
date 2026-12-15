import { z } from "zod";
import { CATEGORY_FILTER_NONE } from "@/lib/analytics-category-filter";
import {
  DEV_RECURRENCE_FORM_CADENCES,
  RECURRENCE_FORM_CADENCES,
  recurrenceCadenceAllowedInCurrentEnv,
} from "@/lib/recurrence";

export const transactionKindSchema = z.enum([
  "expense",
  "income",
  "transfer",
]);

export const categoryKindSchema = z.enum(["expense", "income"]);
export type CategoryKind = z.infer<typeof categoryKindSchema>;

/** Category bucket used when validating categoryId for a transaction kind. */
export function categoryKindForTransactionKind(
  kind: z.infer<typeof transactionKindSchema>,
): CategoryKind | null {
  if (kind === "income") return "income";
  if (kind === "expense") return "expense";
  return null;
}

export const transactionBaseSchema = z.object({
  accountId: z.string().uuid(),
  toAccountId: z.string().uuid().optional().nullable(),
  kind: transactionKindSchema.optional().default("expense"),
  amountMinor: z.number().int().positive(),
  occurredAt: z.string().datetime({ offset: true }).optional(),
  categoryId: z.string().uuid().optional().nullable(),
  merchantId: z.string().uuid().optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
  tagIds: z.array(z.string().uuid()).optional(),
  excludeFromAnalyticsAndBudget: z.boolean().optional().default(false),
  /** Resolved to existing tags or created when the transaction is created. */
  tagNames: z.array(z.string().max(120)).max(50).optional(),
  recurrence: z
    .object({
      cadence: z.enum([
        ...RECURRENCE_FORM_CADENCES,
        ...DEV_RECURRENCE_FORM_CADENCES,
      ]),
      name: z.string().min(1).max(200).optional(),
    })
    .optional(),
});

export const transactionCreateSchema = transactionBaseSchema.extend({
  clientRequestId: z.string().trim().min(1).refine((id) => [...id].length <= 128, "Request ID is too long").optional().nullable(),
}).superRefine((data, ctx) => {
  if (data.recurrence && data.kind === "transfer") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["recurrence"],
      message: "Recurring transfers are not supported",
    });
  }
  if (
    data.recurrence &&
    !recurrenceCadenceAllowedInCurrentEnv(data.recurrence.cadence)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["recurrence", "cadence"],
      message: "Recurrence cadence is not available in production",
    });
  }
  if (data.kind !== "transfer") return;
  if (!data.toAccountId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["toAccountId"],
      message: "toAccountId is required for transfer",
    });
    return;
  }
  if (data.toAccountId === data.accountId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["toAccountId"],
      message: "toAccountId must be different from accountId",
    });
  }
});

export const transactionUpdateSchema = transactionBaseSchema
  .omit({ tagNames: true, recurrence: true, kind: true, excludeFromAnalyticsAndBudget: true })
  .partial()
  .extend({
    kind: transactionKindSchema.optional(),
    excludeFromAnalyticsAndBudget: z.boolean().optional(),
  });

export const accountCreateSchema = z.object({
  name: z.string().min(1).max(200),
  type: z
    .enum([
      "checking",
      "savings",
      "cash",
      "credit",
      "loan",
      "investment",
      "other",
    ])
    .optional(),
  institution: z.string().max(200).optional().nullable(),
  balanceMinor: z.number().int().optional().default(0),
  sortOrder: z.number().int().optional(),
  archived: z.boolean().optional(),
});

export const accountUpdateSchema = accountCreateSchema.omit({ balanceMinor: true }).partial().extend({
  balanceMinor: z.number().int().optional(),
  expectedBalanceMinor: z.number().int().optional(),
}).refine((input) => input.expectedBalanceMinor === undefined || input.balanceMinor !== undefined, {
  path: ["expectedBalanceMinor"],
  message: "Expected balance requires a new balance",
});

/** CSV / ZIP import only — optional systemKey / sourceId for reset round-trip. */
export const accountImportSchema = accountCreateSchema.omit({ balanceMinor: true }).extend({
  balanceMinor: z.number().int().optional(),
  openingBalanceMinor: z.number().int().optional(),
  balanceAdjustmentMinor: z.number().int().optional(),
  currency: z.string().length(3).optional(),
  systemKey: z.enum(["credit", "savings", "investment", "loan"]).optional(),
  sourceId: z.string().uuid().optional(),
});

export const categoryCreateSchema = z.object({
  name: z.string().min(1).max(200),
  kind: categoryKindSchema,
  parentId: z.string().uuid().optional().nullable(),
  archived: z.boolean().optional(),
});

export const categoryUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  parentId: z.string().uuid().optional().nullable(),
  archived: z.boolean().optional(),
});

export const tagCreateSchema = z.object({
  name: z.string().min(1).max(120),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .nullable(),
});

export const merchantCreateSchema = z.object({
  name: z.string().min(1).max(200),
  normalizedName: z.string().max(200).optional().nullable(),
});

export const ruleMatchSchema = z
  .object({
    merchantId: z.string().uuid().optional(),
    accountId: z.string().uuid().optional(),
  })
  .refine((m) => Boolean(m.accountId || m.merchantId), {
    message: "Rule match must include at least an account or a merchant",
  });

export const ruleActionSchema = z.object({
  setCategoryId: z.string().uuid().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
});

export const ruleCreateSchema = z.object({
  name: z.string().min(1).max(200),
  kind: categoryKindSchema,
  priority: z.number().int().optional(),
  match: ruleMatchSchema,
  action: ruleActionSchema,
  active: z.boolean().optional(),
});

export const ruleUpdateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  priority: z.number().int().optional(),
  match: ruleMatchSchema.optional(),
  action: ruleActionSchema.optional(),
  active: z.boolean().optional(),
});

export const recurrentTemplateBodySchema = z.object({
  accountId: z.string().uuid(),
  kind: transactionKindSchema,
  amountMinor: z.number().int().positive(),
  categoryId: z.string().uuid().optional().nullable(),
  merchantId: z.string().uuid().optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
  tagIds: z.array(z.string().uuid()).optional(),
  excludeFromAnalyticsAndBudget: z.boolean().optional().default(false),
});

export const recurrentCreateSchema = z
  .object({
    name: z.string().min(1).max(200),
    cadence: z.enum([
      "every_5_minutes",
      "daily",
      "weekly",
      "biweekly",
      "monthly",
      "quarterly",
      "yearly",
    ]),
    nextRunAt: z.string().datetime({ offset: true }),
    template: recurrentTemplateBodySchema,
    active: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (!recurrenceCadenceAllowedInCurrentEnv(data.cadence)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cadence"],
        message: "Recurrence cadence is not available in production",
      });
    }
  });

export const moneyBudgetScopeTypeSchema = z.enum([
  "workspace",
  "category",
  "account",
  "tag",
]);

export const budgetCreateSchema = z
  .object({
    scopeType: moneyBudgetScopeTypeSchema,
    scopeId: z.string().uuid().optional().nullable(),
    limitAmountMinor: z.number().int().positive(),
  })
  .superRefine((data, ctx) => {
    if (data.scopeType === "workspace") {
      if (data.scopeId != null && data.scopeId !== "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["scopeId"],
          message: "scopeId must be omitted for workspace budgets",
        });
      }
    } else if (!data.scopeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scopeId"],
        message: "scopeId is required for category, account, and tag budgets",
      });
    }
  });

export const analyticsRecurrenceFilterSchema = z.enum(["recurring", "one-time"]);

export const moneyAccountTypeFilterSchema = z.enum([
  "checking",
  "savings",
  "cash",
  "credit",
  "loan",
  "investment",
  "other",
]);

export const ANALYTICS_MAX_RANGE_MS = 366 * 24 * 60 * 60 * 1000;

const analyticsFiltersObjectSchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  accountIds: z.array(z.string().uuid()).optional(),
  accountTypes: z.array(moneyAccountTypeFilterSchema).optional(),
  excludeAccountTypes: z.array(moneyAccountTypeFilterSchema).optional(),
  categoryIds: z
    .array(z.union([z.string().uuid(), z.literal(CATEGORY_FILTER_NONE)]))
    .optional(),
  merchantIds: z.array(z.string().uuid()).optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  kinds: z.array(transactionKindSchema).optional(),
  recurrence: analyticsRecurrenceFilterSchema.optional(),
  recurrenceSourceIds: z.array(z.string().uuid()).optional(),
});

function refineAnalyticsRange(
  val: { from?: string; to?: string },
  ctx: z.RefinementCtx,
) {
  if (!val.from || !val.to) return;
  const fromMs = Date.parse(val.from);
  const toMs = Date.parse(val.to);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return;
  if (fromMs > toMs) {
    ctx.addIssue({
      code: "custom",
      message: "from must be before to",
      path: ["from"],
    });
  }
  if (toMs - fromMs > ANALYTICS_MAX_RANGE_MS) {
    ctx.addIssue({
      code: "custom",
      message: "Analytics date range cannot exceed 366 days",
      path: ["to"],
    });
  }
}

export const analyticsFiltersSchema =
  analyticsFiltersObjectSchema.superRefine(refineAnalyticsRange);

export const transactionListSortSchema = z.enum([
  "occurredAt",
  "amountMinor",
  "kind",
  "createdAt",
]);

export type TransactionListSortKey = z.infer<typeof transactionListSortSchema>;

export const transactionListQuerySchema = analyticsFiltersObjectSchema
  .extend({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    sort: transactionListSortSchema.default("occurredAt"),
    dir: z.enum(["asc", "desc"]).default("desc"),
    /**
     * When false, skip COUNT(*); total is null; hasMore from LIMIT pageSize+1.
     * Default true preserves exact totals for analytics / drilldown.
     */
    includeTotal: z.coerce.boolean().default(true),
    /** Keyset cursor: base64url(`${occurredAt}|${id}`) for occurredAt sort. */
    cursor: z.string().min(1).max(512).optional(),
  })
  .superRefine(refineAnalyticsRange);

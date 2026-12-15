import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { moneyAccount } from "@/db/schema/money";
import { workspace, workspaceMember } from "@/db/schema/workspace";
import { isDbUnreachable } from "@/lib/db-errors";
import { cloneMoneyWorkspaceStructure } from "@/lib/money-clone-workspace";
import { resetWorkspaceData } from "@/lib/workspace-reset";
import { writeAuditEvent } from "@/lib/audit-log";
import { withMoneyLedger } from "@/lib/money-ledger";
import { MoneyServiceError } from "@/lib/money-service-error";
import { moneyAccountHasActivity } from "@/lib/money-services/accounts";
import { assertWorkspaceAppAccess } from "@/lib/workspace-app-access";
import {
  assertWorkspaceOwner,
  isWorkspaceIdCookieSafe,
} from "@/lib/workspace-context";
import {
  workspaceCurrencyPatchSchema,
  workspaceTimezonePatchSchema,
} from "@/lib/validators/workspace";
import type { WorkspaceAppKey } from "@/db/schema/workspace";

const cloneBodySchema = z.object({
  targetWorkspaceId: z.string().uuid(),
});

export async function patchWorkspaceCurrency(userSub: string, body: unknown) {
  const parsed = workspaceCurrencyPatchSchema.safeParse(body);
  if (!parsed.success) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  const workspaceId = parsed.data.workspaceId.toLowerCase();
  const defaultCurrency = parsed.data.defaultCurrency.toUpperCase();
  if (!/^[A-Z]{3}$/.test(defaultCurrency)) throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  async function assertAccess() {
    if (!await assertWorkspaceAppAccess(userSub, workspaceId, "money")) {
      throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
    }
  }
  await assertAccess();
  return withMoneyLedger(workspaceId, async (scope) => {
    await assertAccess();
    const current = scope.workspaces.get(workspaceId)!.defaultCurrency;
    if (current === defaultCurrency) return { workspaceId, defaultCurrency };
    const [activity] = await db.execute<{ active: boolean; conflicting_currency: boolean }>(sql`
      WITH funded AS (
        SELECT ${moneyAccount.currency} FROM ${moneyAccount}
        WHERE ${moneyAccount.workspaceId} = ${workspaceId} AND ${moneyAccountHasActivity}
      )
      SELECT (EXISTS (SELECT 1 FROM funded)
        OR EXISTS (SELECT 1 FROM money_transaction WHERE workspace_id = ${workspaceId})
        OR EXISTS (SELECT 1 FROM money_balance_adjustment WHERE workspace_id = ${workspaceId})) AS active,
        (EXISTS (SELECT 1 FROM funded WHERE currency <> ${defaultCurrency}) OR NOT EXISTS (SELECT 1 FROM funded)) AS conflicting_currency
    `);
    if (activity.active && current !== null) throw new MoneyServiceError("CONFLICT", "CURRENCY_LOCKED");
    if (activity.active && activity.conflicting_currency) throw new MoneyServiceError("CONFLICT", "MIXED_CURRENCY");
    await db.update(workspace).set({ defaultCurrency }).where(eq(workspace.id, workspaceId));
    await db.update(moneyAccount).set({ currency: defaultCurrency }).where(eq(moneyAccount.workspaceId, workspaceId));
    return { workspaceId, defaultCurrency };
  });
}

export async function patchWorkspaceTimezone(userSub: string, body: unknown) {
  const parsed = workspaceTimezonePatchSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((i) => i.message).join("; ") || "Validation failed",
    );
  }

  const member = await db
    .select({ workspaceId: workspaceMember.workspaceId })
    .from(workspaceMember)
    .where(
      and(
        eq(workspaceMember.userSub, userSub),
        eq(workspaceMember.workspaceId, parsed.data.workspaceId),
      ),
    )
    .limit(1);
  if (member.length === 0) throw new Error("FORBIDDEN");

  const [existing] = await db
    .select({ tzName: workspace.tzName })
    .from(workspace)
    .where(eq(workspace.id, parsed.data.workspaceId))
    .limit(1);
  if (!existing) throw new Error("NOT_FOUND");
  if (existing.tzName === parsed.data.tzName) {
    return {
      workspaceId: parsed.data.workspaceId,
      tzName: existing.tzName,
      unchanged: true as const,
    };
  }

  const [updated] = await db
    .update(workspace)
    .set({ tzName: parsed.data.tzName })
    .where(eq(workspace.id, parsed.data.workspaceId))
    .returning({
      workspaceId: workspace.id,
      tzName: workspace.tzName,
    });

  return { ...updated!, unchanged: false as const };
}

export async function cloneMoneyWorkspaceApi(
  userSub: string,
  sourceWorkspaceId: string,
  body: unknown,
) {
  const parsed = cloneBodySchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((i) => i.message).join("; ") || "Validation failed",
    );
  }

  const { targetWorkspaceId } = parsed.data;
  if (targetWorkspaceId === sourceWorkspaceId) {
    throw new Error("Source and target must differ");
  }

  async function assertAccess() {
    if (!await assertWorkspaceAppAccess(userSub, sourceWorkspaceId, "money") ||
        !await assertWorkspaceOwner(userSub, targetWorkspaceId)) {
      throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
    }
  }
  await assertAccess();
  await cloneMoneyWorkspaceStructure(sourceWorkspaceId, targetWorkspaceId, assertAccess);
  await writeAuditEvent({
    action: "workspace.money.cloned",
    userSub,
    workspaceId: targetWorkspaceId,
    detail: { sourceWorkspaceId },
  });
  return { ok: true as const };
}

export async function resetMoneyWorkspaceApi(
  userSub: string,
  workspaceId: string,
) {
  const ownerOk = await assertWorkspaceOwner(userSub, workspaceId);
  if (!ownerOk) throw new Error("FORBIDDEN");

  try {
    await resetWorkspaceData(workspaceId, userSub);
  } catch (e) {
    if (isDbUnreachable(e)) throw new Error("DB_UNAVAILABLE");
    throw e;
  }
  await writeAuditEvent({
    action: "workspace.money.reset",
    userSub,
    workspaceId,
  });
  return { ok: true as const };
}

export async function setActiveWorkspaceApi(
  userSub: string,
  workspaceId: string,
  app: WorkspaceAppKey,
): Promise<void> {
  if (!isWorkspaceIdCookieSafe(workspaceId)) {
    throw new Error("BAD_REQUEST");
  }
  const ok = await assertWorkspaceAppAccess(userSub, workspaceId, "money");
  if (!ok) throw new Error("FORBIDDEN");
  if (app !== "money") throw new Error("Unsupported app");
}

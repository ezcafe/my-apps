import { eq } from "drizzle-orm";
import { investmentTradeJournal } from "@/db/schema/investment";
import { withMoneyLedger } from "@/lib/money-ledger";
import { MoneyServiceError } from "@/lib/money-service-error";
import {
  moneyAccount,
  moneyBalanceAdjustment,
  moneyCreateRequest,
  moneyBudget,
  moneyCategory,
  moneyMerchant,
  moneyRecurrentTemplate,
  moneyRule,
  moneyTag,
  moneyTransaction,
  moneyTransactionInvestment,
} from "@/db/schema/money";
import { workspace } from "@/db/schema/workspace";

/** Deletes all Money ledger rows for a workspace and clears its default currency. */
export async function resetMoneyWorkspaceData(workspaceId: string) {
  await withMoneyLedger(workspaceId, async ({ tx }) => {
    const journals = await tx.select({ id: investmentTradeJournal.id }).from(investmentTradeJournal)
      .where(eq(investmentTradeJournal.workspaceId, workspaceId)).limit(1);
    const linked = await tx.select({ id: moneyTransaction.id }).from(moneyTransaction)
      .innerJoin(moneyTransactionInvestment, eq(moneyTransactionInvestment.transactionId, moneyTransaction.id))
      .where(eq(moneyTransaction.workspaceId, workspaceId)).limit(1);
    if (journals.length || linked.length) throw new MoneyServiceError("CONFLICT", "UNKNOWN_INVESTMENT_EFFECT");
    await tx
      .delete(moneyTransaction)
      .where(eq(moneyTransaction.workspaceId, workspaceId));
    await tx.delete(moneyBudget).where(eq(moneyBudget.workspaceId, workspaceId));
    await tx.delete(moneyRule).where(eq(moneyRule.workspaceId, workspaceId));
    await tx
      .delete(moneyRecurrentTemplate)
      .where(eq(moneyRecurrentTemplate.workspaceId, workspaceId));
    await tx
      .delete(moneyMerchant)
      .where(eq(moneyMerchant.workspaceId, workspaceId));
    await tx.delete(moneyTag).where(eq(moneyTag.workspaceId, workspaceId));
    await tx
      .delete(moneyCategory)
      .where(eq(moneyCategory.workspaceId, workspaceId));
    await tx.delete(moneyBalanceAdjustment).where(eq(moneyBalanceAdjustment.workspaceId, workspaceId));
    await tx.delete(moneyCreateRequest).where(eq(moneyCreateRequest.workspaceId, workspaceId));
    await tx
      .delete(moneyAccount)
      .where(eq(moneyAccount.workspaceId, workspaceId));
    await tx
      .update(workspace)
      .set({ defaultCurrency: null })
      .where(eq(workspace.id, workspaceId));
  });
}

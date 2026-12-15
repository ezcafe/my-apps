#!/usr/bin/env node
import postgres from "postgres";
import { reconcileMoneyBalances } from "./audit-money-balances.mjs";

const [workspaceId, ...extra] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(workspaceId ?? "") || extra.length) {
  console.error("Set DATABASE_URL for money_app and pass one authorized workspace UUID.");
  process.exit(1);
}

class AuditError extends Error {}

let sql;
try {
  sql = postgres(url, { max: 1, prepare: false, connect_timeout: 5 });
  const report = await sql.begin("isolation level repeatable read read only", async (tx) => {
    const [identity] = await tx`
      SELECT current_user = 'money_app' AND session_user = 'money_app'
        AND NOT rolsuper AND NOT rolbypassrls
        AND NOT pg_has_role(rolname, 'money_cron', 'MEMBER') AS allowed
      FROM pg_roles WHERE rolname = current_user
    `;
    if (!identity?.allowed) throw new AuditError("The audit requires the money_app login with RLS.");

    const [schema] = await tx`
      SELECT to_regclass('public.investment_fx_quote') IS NOT NULL AS baseline,
        row_security_active('public.money_account') AND row_security_active('public.money_transaction')
          AND row_security_active('public.money_transaction_investment')
          AND row_security_active('public.investment_trade_journal') AS base_rls,
        (
          SELECT COUNT(*)::int FROM pg_attribute WHERE NOT attisdropped AND (
            (attrelid = 'public.money_account'::regclass AND attname = 'opening_balance_minor') OR
            (attrelid = 'public.money_transaction'::regclass AND attname IN ('balance_applied','transfer_direction'))
          )
        ) AS ledger_columns,
        to_regclass('public.money_balance_adjustment') AS adjustment_table,
        to_regclass('public.money_create_request') AS requests_table,
        to_regclass('public.investment_statement_source') AS source_table
    `;
    const upgraded = schema.ledger_columns === 3 && schema.adjustment_table && schema.requests_table && schema.source_table;
    const legacy = schema.ledger_columns === 0 && !schema.adjustment_table && !schema.requests_table && !schema.source_table;
    if (!schema.baseline || !schema.base_rls || (!upgraded && !legacy)) {
      throw new AuditError("The ledger schema or RLS setup is incomplete or unsupported.");
    }
    if (upgraded) {
      const [rls] = await tx`
        SELECT row_security_active('public.money_balance_adjustment')
          AND row_security_active('public.money_create_request')
          AND row_security_active('public.investment_statement_source') AS active
      `;
      if (!rls.active) throw new AuditError("Ledger RLS is incomplete.");
    }

    await tx`SELECT set_config('app.workspace_id', ${workspaceId}, true)`;
    const [workspace] = await tx`
      SELECT id, default_currency FROM public.workspace
      WHERE id = ${workspaceId} AND id = public.app_current_workspace_id()
    `;
    if (!workspace) throw new AuditError("The requested workspace is unavailable.");
    const accounts = await tx`
      SELECT id, currency, balance_minor::text,
        ${upgraded ? tx`opening_balance_minor::text` : tx`NULL::text`} AS opening_balance_minor
      FROM public.money_account WHERE workspace_id = ${workspace.id} ORDER BY id
    `;
    const transactions = await tx`
      SELECT t.id, t.account_id, t.kind, t.amount_minor::text, t.occurred_at::text, t.transfer_pair_id,
        ${upgraded ? tx`t.transfer_direction` : tx`NULL::text`} AS transfer_direction,
        ${upgraded ? tx`t.balance_applied` : tx`NULL::boolean`} AS balance_applied,
        (link.transaction_id IS NOT NULL OR EXISTS (
          SELECT 1 FROM public.investment_trade_journal j
          WHERE j.closed_transaction_id = t.id AND j.workspace_id = t.workspace_id
        )) AS investment_linked,
        (link.transaction_id IS NOT NULL AND instrument.id IS NULL) AS investment_link_missing
      FROM public.money_transaction t
      LEFT JOIN public.money_transaction_investment link ON link.transaction_id = t.id
      LEFT JOIN public.investment_instrument instrument
        ON instrument.id = link.instrument_id AND instrument.workspace_id = t.workspace_id
      WHERE t.workspace_id = ${workspace.id} ORDER BY t.id
    `;
    const adjustments = upgraded ? await tx`
      SELECT id, account_id, before_minor::text, delta_minor::text, after_minor::text
      FROM public.money_balance_adjustment WHERE workspace_id = ${workspace.id} ORDER BY id
    ` : [];
    return {
      workspaceId: workspace.id,
      ...reconcileMoneyBalances({ workspaceCurrency: workspace.default_currency, accounts, transactions, adjustments }),
    };
  });
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.counts.mismatch || report.counts.needs_review || report.findings.length ? 2 : 0;
} catch (error) {
  console.error(error instanceof AuditError ? error.message : "Could not audit the workspace. Check database access and migration status.");
  process.exitCode = 1;
} finally {
  await sql?.end({ timeout: 5 });
}

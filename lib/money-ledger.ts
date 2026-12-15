import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import {
  db, isDbTransactionBound, restoreWorkspaceRlsConfig, runInWorkspace, setWorkspaceRlsConfig, withDbSavepoint,
} from "@/db";
import { workspace } from "@/db/schema/workspace";
import type { MoneyTx } from "./money-account-balance";
import { MoneyServiceError } from "./money-service-error";

export type MoneyLedgerWorkspace = { id: string; defaultCurrency: string | null };
type Scope = {
  tx: MoneyTx;
  workspaces: ReadonlyMap<string, MoneyLedgerWorkspace>;
  inWorkspace: <T>(id: string, run: (workspace: MoneyLedgerWorkspace) => Promise<T>) => Promise<T>;
};
const ledgerScope = new AsyncLocalStorage<Scope>();

function normalizeWorkspaceId(workspaceId: string): string {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(workspaceId)) {
    throw new MoneyServiceError("BAD_REQUEST", "INVALID_INPUT");
  }
  return workspaceId.toLowerCase();
}

function advisoryKey(workspaceId: string) {
  const bytes = createHash("sha256").update(`money:ledger:v1:${workspaceId}`).digest();
  return [bytes.readInt32BE(0), bytes.readInt32BE(4)] as const;
}

async function currentWorkspaceId() {
  const [row] = await db.execute<{ id: string | null }>(sql`SELECT app_current_workspace_id() AS id`);
  return row.id;
}

async function switchWorkspace(id: string) {
  await setWorkspaceRlsConfig(id);
  if (await currentWorkspaceId() !== id) throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
}

function isLockFailure(error: unknown): boolean {
  let candidate = error;
  while (candidate instanceof Error) {
    const code = "code" in candidate ? candidate.code : undefined;
    if (code === "55P03" || code === "40P01") return true;
    candidate = candidate.cause;
  }
  return false;
}

/** The caller authorizes every workspace before entering and rechecks permissions after acquiring the locks. */
export async function withMoneyLedger<T>(
  workspaceId: string,
  run: (scope: Scope) => Promise<T>,
  additionalWorkspaceIds: readonly string[] = [],
): Promise<T> {
  const primary = normalizeWorkspaceId(workspaceId);
  const ids = [...new Set([primary, ...additionalWorkspaceIds.map(normalizeWorkspaceId)])];
  const active = ledgerScope.getStore();
  if (active) {
    if (ids.some((id) => !active.workspaces.has(id))) throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
    return active.inWorkspace(primary, () => run(active));
  }

  async function locked() {
    const priorWorkspace = await currentWorkspaceId();
    const [timeout] = await db.execute<{ milliseconds: string }>(sql`
      SELECT setting AS milliseconds FROM pg_settings WHERE name = 'lock_timeout'
    `);
    const changeTimeout = Number(timeout.milliseconds) === 0 || Number(timeout.milliseconds) > 2000;
    if (changeTimeout) await db.execute(sql`SELECT set_config('lock_timeout', '2s', true)`);
    const keys = new Map(ids.map(advisoryKey).map((key) => [key.join(","), key]));
    for (const [first, second] of [...keys.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
      await db.execute(sql`SELECT pg_advisory_xact_lock(${first}::int4, ${second}::int4)`);
    }

    const workspaces = new Map<string, MoneyLedgerWorkspace>();
    for (const id of ids) {
      await switchWorkspace(id);
      const [info] = await db.select({ id: workspace.id, defaultCurrency: workspace.defaultCurrency })
        .from(workspace).where(eq(workspace.id, id));
      if (!info) throw new MoneyServiceError("NOT_FOUND", "NOT_FOUND");
      workspaces.set(id, info);
    }
    const scope: Scope = {
      tx: db as unknown as MoneyTx,
      workspaces,
      async inWorkspace(id, operation) {
        const target = workspaces.get(normalizeWorkspaceId(id));
        if (!target) throw new MoneyServiceError("FORBIDDEN", "FORBIDDEN");
        const before = await currentWorkspaceId();
        await switchWorkspace(target.id);
        const result = await operation(target);
        await restoreWorkspaceRlsConfig(before);
        return result;
      },
    };
    const result = await ledgerScope.run(scope, () => scope.inWorkspace(primary, () => run(scope)));
    await restoreWorkspaceRlsConfig(priorWorkspace);
    if (changeTimeout) await db.execute(sql`SELECT set_config('lock_timeout', ${`${timeout.milliseconds}ms`}, true)`);
    return result;
  }

  try {
    return await (isDbTransactionBound() ? withDbSavepoint(locked) : runInWorkspace(primary, locked));
  } catch (error) {
    if (isLockFailure(error)) throw new MoneyServiceError("LOCK_TIMEOUT", "LOCK_TIMEOUT", true);
    throw error;
  }
}

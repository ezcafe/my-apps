import { AsyncLocalStorage } from "node:async_hooks";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

type Schema = typeof schema;
export type AppDatabase = PostgresJsDatabase<Schema>;

const globalForMoney = globalThis as unknown as {
  __money_pg_client?: ReturnType<typeof postgres>;
  __money_db_instance?: AppDatabase;
  __money_maintenance_db_instance?: AppDatabase;
};
const workspaceDbStorage = new AsyncLocalStorage<AppDatabase>();

function createClient(connectionString: string, max: number, applicationName: string) {
  const startupTimeoutsEnabled = process.env.PG_STARTUP_TIMEOUTS !== "0";
  return postgres(connectionString, {
    max,
    prepare: false,
    infer: true,
    idle_timeout: 30,
    connect_timeout: 5,
    max_lifetime: 60 * 30,
    connection: {
      application_name: applicationName,
      ...(startupTimeoutsEnabled
        ? {
            statement_timeout: 5_000,
            lock_timeout: 2_000,
            idle_in_transaction_session_timeout: 10_000,
          }
        : {}),
    },
  });
}

function getClient() {
  if (!globalForMoney.__money_pg_client) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }
    globalForMoney.__money_pg_client = createClient(
      connectionString,
      Number(process.env.PG_POOL_MAX ?? 10),
      "apps-money",
    );
  }
  return globalForMoney.__money_pg_client;
}

function getMaintenanceDbInstance(): AppDatabase {
  if (!globalForMoney.__money_maintenance_db_instance) {
    const url = process.env.DATABASE_MAINTENANCE_URL?.trim();
    if (!url) throw new Error("DATABASE_MAINTENANCE_URL is not set");
    if (url === process.env.DATABASE_URL?.trim()) {
      throw new Error("DATABASE_MAINTENANCE_URL must use a separate money_maintenance login");
    }
    const max = Number(process.env.PG_MAINTENANCE_POOL_MAX ?? 3);
    const client = createClient(url, max, "apps-money-maintenance");
    globalForMoney.__money_maintenance_db_instance = drizzle(client, { schema });
  }
  return globalForMoney.__money_maintenance_db_instance;
}

function getDbInstance(): AppDatabase {
  if (!globalForMoney.__money_db_instance) {
    globalForMoney.__money_db_instance = drizzle(getClient(), { schema });
  }
  return globalForMoney.__money_db_instance;
}

function currentDb(): AppDatabase {
  return workspaceDbStorage.getStore() ?? getDbInstance();
}

/** True when `db` proxy is bound to an open ALS transaction (RLS or withDbTransaction). */
export function isDbTransactionBound(): boolean {
  return workspaceDbStorage.getStore() != null;
}

export const db = new Proxy({} as AppDatabase, {
  get(_, prop, receiver) {
    const instance = currentDb();
    const value = Reflect.get(instance as object, prop, receiver);
    if (typeof value === "function") {
      return value.bind(instance);
    }
    return value;
  },
});

/**
 * Runs a callback with `app.workspace_id` set in the transaction scope.
 * Use this wrapper when enabling strict Postgres RLS in runtime paths.
 */
export async function withWorkspaceRls<T>(
  workspaceId: string,
  run: (tx: Parameters<Parameters<AppDatabase["transaction"]>[0]>[0]) => Promise<T>,
  config?: Parameters<AppDatabase["transaction"]>[1],
): Promise<T> {
  return getDbInstance().transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.workspace_id', ${workspaceId}, true)`);
    return workspaceDbStorage.run(tx as AppDatabase, () => run(tx));
  }, config);
}

export const runInWorkspace = withWorkspaceRls;

/** Set `app.workspace_id` on the current transaction (must already be inside one). */
export async function setWorkspaceRlsConfig(workspaceId: string): Promise<void> {
  await db.execute(
    sql`SELECT set_config('app.workspace_id', ${workspaceId}, true)`,
  );
}

/**
 * Run audited cross-tenant work using a separate maintenance login.
 */
export async function withBypassRls<T>(run: () => Promise<T>): Promise<T> {
  return getMaintenanceDbInstance().transaction(async (tx) => {
    const [identity] = await tx.execute<{ permitted: boolean }>(sql`
      SELECT
        rolname = 'money_maintenance'
        AND NOT rolsuper
        AND NOT rolbypassrls
        AND pg_has_role(rolname, 'money_cron', 'SET') AS permitted
      FROM pg_roles
      WHERE rolname = session_user
    `);
    if (!identity?.permitted) {
      throw new Error("DATABASE_MAINTENANCE_URL must use the money_maintenance login with SET access to money_cron");
    }
    await tx.execute(sql`SET LOCAL ROLE money_cron`);
    return workspaceDbStorage.run(tx as AppDatabase, run);
  });
}

/** Top-level DB transaction that binds `db` proxy to the tx via ALS. */
export async function withDbTransaction<T>(
  run: () => Promise<T>,
): Promise<T> {
  return getDbInstance().transaction(async (tx) => {
    return workspaceDbStorage.run(tx as AppDatabase, () => run());
  });
}

/** Roll back one unit of work inside the current transaction while keeping its RLS scope. */
export async function withDbSavepoint<T>(run: () => Promise<T>): Promise<T> {
  const tx = workspaceDbStorage.getStore();
  if (!tx) throw new Error("A transaction is required for a savepoint");
  return tx.transaction((savepoint) => workspaceDbStorage.run(savepoint as AppDatabase, run));
}

/** Clear or restore a scope using the current transaction. */
export async function restoreWorkspaceRlsConfig(workspaceId: string | null): Promise<void> {
  await setWorkspaceRlsConfig(workspaceId ?? "");
}

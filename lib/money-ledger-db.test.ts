import assert from "node:assert/strict";
import { AsyncResource } from "node:async_hooks";
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { test } from "node:test";
import { promisify } from "node:util";
import postgres from "postgres";

const exec = promisify(execFile);
const fixtureAdmin = process.env.MONEY_LEDGER_TEST_ADMIN_URL;
const fixtureApp = process.env.MONEY_LEDGER_TEST_APP_URL;

function disposableUrls() {
  const admin = new URL(fixtureAdmin!);
  const app = new URL(fixtureApp!);
  for (const url of [admin, app]) {
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
    assert.match(url.pathname, /^\/money_ledger_test(?:_[a-z0-9]+)?$/);
    assert.ok(url.port && !url.search);
  }
  assert.equal(admin.host, app.host);
  assert.equal(admin.pathname, app.pathname);
  assert.equal(app.username, "money_app");
  return { admin, app };
}

async function runAudit(url: URL, workspaceId?: string) {
  return exec(process.execPath, ["scripts/recompute-money-balances.mjs", ...(workspaceId ? [workspaceId] : [])], {
    env: { ...process.env, DATABASE_URL: url.href },
  }).then(
    ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
    (error: { code: number; stdout: string; stderr: string }) => ({ code: error.code, stdout: error.stdout, stderr: error.stderr }),
  );
}

const fixtureMissing = !fixtureAdmin || !fixtureApp;

test("A1 audit never rewrites legacy balances", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY !== "1" }, async () => {
  const { admin, app } = disposableUrls();
  const db = postgres(admin.href, { max: 1 });
  const workspaceId = randomUUID();
  const outgoing = randomUUID();
  const incoming = randomUUID();
  const transferPair = randomUUID();
  const singleLegPair = randomUUID();
  const outId = "ffffffff-ffff-4fff-bfff-ffffffffffff";
  const inId = "00000000-0000-4000-8000-000000000001";
  try {
    const [identity] = await db`
      SELECT current_database() AS database, current_setting('server_version_num')::int AS version,
             EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid = 'money_account'::regclass
               AND attname = 'opening_balance_minor' AND NOT attisdropped) AS upgraded
    `;
    assert.equal(identity.database, admin.pathname.slice(1));
    assert.ok(identity.version >= 180000 && identity.version < 190000);
    assert.equal(identity.upgraded, false);
    await db`
      INSERT INTO workspace (id, name, kind, default_currency)
      VALUES (${workspaceId}, 'fixture private workspace', 'shared', 'VND')
    `;
    await db`
      INSERT INTO money_account (id, workspace_id, name, currency, balance_minor, archived)
      VALUES (${outgoing}, ${workspaceId}, 'fixture private account', 'VND', 400, true),
             (${incoming}, ${workspaceId}, 'fixture private account', 'VND', 9007199254740993, false)
    `;
    await db`
      INSERT INTO money_transaction (id, workspace_id, account_id, kind, amount_minor, occurred_at, created_at, created_by_sub, transfer_pair_id, notes)
      VALUES (${outId}, ${workspaceId}, ${outgoing}, 'transfer', 100, '2026-01-01', '2026-01-01', 'fixture', ${transferPair}, 'fixture private note'),
             (${inId}, ${workspaceId}, ${incoming}, 'transfer', 100, '2026-01-01', '2026-01-01', 'fixture', ${transferPair}, NULL),
             (${randomUUID()}, ${workspaceId}, ${incoming}, 'transfer', 50, '2026-01-01', '2026-01-01', 'fixture', ${singleLegPair}, NULL)
    `;
    const accounts = () => db`SELECT * FROM money_account WHERE workspace_id = ${workspaceId} ORDER BY id`;
    const transactions = () => db`SELECT * FROM money_transaction WHERE workspace_id = ${workspaceId} ORDER BY id`;
    const before = [await accounts(), await transactions()];
    const report = await runAudit(app, workspaceId);
    const denied = await runAudit(admin, workspaceId);
    const omitted = await runAudit(app);
    const nonexistent = await runAudit(app, randomUUID());
    assert.deepEqual([await accounts(), await transactions()], before, "audit must never rewrite stored rows");
    assert.equal(report.code, 2, report.stderr);
    assert.equal(denied.code, 1);
    assert.equal(omitted.code, 1);
    assert.equal(nonexistent.code, 1);
    assert.match(report.stdout, /UNKNOWN_OPENING_BALANCE/);
    assert.match(report.stdout, /MISSING_DIRECTION/);
    assert.match(report.stdout, /INVALID_PAIR/);
    assert.match(report.stdout, /"9007199254740993"/);
    assert.doesNotMatch(report.stdout + report.stderr, /fixture private/);
  } finally {
    await db`DELETE FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    await db`DELETE FROM workspace WHERE id = ${workspaceId}`;
    await db.end();
  }
});

test("B1 new writes cannot insert a one-legged transfer", { skip: fixtureMissing }, async () => {
  const { admin } = disposableUrls();
  const db = postgres(admin.href, { max: 1 });
  try {
    await assert.rejects(db.begin(async (tx) => {
      const workspaceId = randomUUID();
      const accountId = randomUUID();
      await tx`INSERT INTO workspace (id, name, kind) VALUES (${workspaceId}, 'fixture', 'shared')`;
      await tx`INSERT INTO money_account (id, workspace_id, name) VALUES (${accountId}, ${workspaceId}, 'fixture')`;
      try {
        await tx`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub)
          VALUES (${workspaceId}, ${accountId}, 'transfer', 100, now(), 'fixture')`;
      } catch (error) {
        assert.equal((error as { code?: string }).code, "23514");
        throw new Error("invalid insert rejected");
      }
      throw new Error("invalid insert accepted");
    }), { message: "invalid insert rejected" });
  } finally {
    await db.end();
  }
});

test("B3-core direct Drizzle reads reject unsafe legacy minor units", { skip: fixtureMissing }, async () => {
  const { admin, app } = disposableUrls();
  const owner = postgres(admin.href, { max: 1 });
  const client = postgres(app.href, { max: 1, prepare: false });
  const { drizzle } = await import("drizzle-orm/postgres-js");
  const { moneyAccount, moneyTransaction } = await import("../db/schema/money");
  const workspaceId = randomUUID();
  let created = false;
  try {
    await owner`INSERT INTO workspace (id, name, kind) VALUES (${workspaceId}, 'fixture', 'shared')`;
    created = true;
    const [account] = await owner`INSERT INTO money_account (workspace_id, name, balance_minor)
      VALUES (${workspaceId}, 'fixture', 9007199254740993) RETURNING id`;
    await owner`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub)
      VALUES (${workspaceId}, ${account.id}, 'income', -9007199254740993, now(), 'fixture')`;
    const model = drizzle(client);
    const { sql } = await import("drizzle-orm");
    await model.transaction(async (scoped) => {
      await scoped.execute(sql`SELECT set_config('app.workspace_id', ${workspaceId}, true)`);
      await assert.rejects(scoped.select({ value: moneyAccount.balanceMinor }).from(moneyAccount), { reason: "UNSAFE_STORED_MINOR" });
      await assert.rejects(scoped.select({ value: moneyTransaction.amountMinor }).from(moneyTransaction), { reason: "UNSAFE_STORED_MINOR" });
    });
    assert.deepEqual(await model.select({ value: moneyAccount.balanceMinor }).from(moneyAccount), []);
    const report = await runAudit(app, workspaceId);
    assert.equal(report.code, 2);
    assert.match(report.stdout, /"9007199254740993"/);
    assert.match(report.stdout, /"-9007199254740993"/);
  } finally {
    if (created) {
      await owner`DELETE FROM money_transaction WHERE workspace_id = ${workspaceId}`;
      await owner`DELETE FROM workspace WHERE id = ${workspaceId}`;
    }
    await client.end();
    await owner.end();
  }
});

test("B1 upgrade keeps history unknown and preserves legacy SET NULL links", {
  skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY !== "1",
}, async () => {
  const { admin } = disposableUrls();
  const db = postgres(admin.href, { max: 1 });
  const { readFile } = await import("node:fs/promises");
  const rollback = new Error("fixture rollback");
  try {
    await assert.rejects(db.begin(async (tx) => {
      const workspaceId = randomUUID();
      const accountId = randomUUID();
      const pairId = randomUUID();
      await tx`INSERT INTO workspace (id, name, kind) VALUES (${workspaceId}, 'fixture', 'shared')`;
      await tx`INSERT INTO money_account (id, workspace_id, name, balance_minor) VALUES (${accountId}, ${workspaceId}, 'fixture', 400)`;
      const [category] = await tx`INSERT INTO money_category (workspace_id, name, kind) VALUES (${workspaceId}, 'fixture', 'expense') RETURNING id`;
      const [merchant] = await tx`INSERT INTO money_merchant (workspace_id, name) VALUES (${workspaceId}, 'fixture') RETURNING id`;
      const [recurrence] = await tx`INSERT INTO money_recurrent_template (workspace_id, name, next_run_at, template)
        VALUES (${workspaceId}, 'fixture', now(), '{}') RETURNING id`;
      await tx`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub,
          transfer_pair_id, category_id, merchant_id, recurrence_source_id)
        VALUES (${workspaceId}, ${accountId}, 'transfer', 100, now(), 'fixture', ${pairId}, ${category.id}, ${merchant.id}, ${recurrence.id})`;
      const migration = await readFile("db/migrations/0057_money_ledger_integrity.sql", "utf8");
      await tx.unsafe(migration);
      const [account] = await tx`SELECT opening_balance_minor, balance_minor FROM money_account WHERE id = ${accountId}`;
      assert.deepEqual(account, { opening_balance_minor: null, balance_minor: "400" });
      await tx`DELETE FROM money_category WHERE id = ${category.id}`;
      await tx`DELETE FROM money_merchant WHERE id = ${merchant.id}`;
      await tx`DELETE FROM money_recurrent_template WHERE id = ${recurrence.id}`;
      const [legacy] = await tx`SELECT category_id, merchant_id, recurrence_source_id, transfer_direction, balance_applied
        FROM money_transaction WHERE workspace_id = ${workspaceId}`;
      assert.deepEqual(legacy, { category_id: null, merchant_id: null, recurrence_source_id: null, transfer_direction: null, balance_applied: null });
      const [known] = await tx`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at,
          created_by_sub, transfer_pair_id, transfer_direction, balance_applied)
        VALUES (${workspaceId}, ${accountId}, 'transfer', 100, now(), 'fixture', ${pairId}, 'out', true) RETURNING id`;
      await assert.rejects(tx.savepoint((sp) => sp`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor,
          occurred_at, created_by_sub, transfer_pair_id, transfer_direction) VALUES (${workspaceId}, ${accountId}, 'transfer',
          100, now(), 'fixture', ${pairId}, 'out')`), { code: "23505" });
      await assert.rejects(tx.savepoint((sp) => sp`UPDATE money_transaction SET transfer_direction = NULL WHERE id = ${known.id}`), { code: "23514" });
      await assert.rejects(tx.savepoint((sp) => sp`UPDATE money_transaction SET balance_applied = false WHERE id = ${known.id}`), { code: "23514" });
      await assert.rejects(tx.savepoint((sp) => sp`UPDATE money_transaction SET transfer_pair_id = NULL WHERE id = ${known.id}`), { code: "23514" });
      await assert.rejects(tx.savepoint((sp) => sp`INSERT INTO money_balance_adjustment
        (workspace_id, account_id, before_minor, delta_minor, after_minor, created_by_sub, source)
        VALUES (${workspaceId}, ${accountId}, 0, 9007199254740993, 9007199254740993, 'fixture', 'manual')`), { code: "23514" });
      const foreign = randomUUID();
      await tx`INSERT INTO workspace (id, name, kind) VALUES (${foreign}, 'fixture', 'shared')`;
      await assert.rejects(tx.savepoint((sp) => sp`INSERT INTO money_balance_adjustment
        (workspace_id, account_id, before_minor, delta_minor, after_minor, created_by_sub, source)
        VALUES (${foreign}, ${accountId}, 0, 1, 1, 'fixture', 'manual')`), { code: "23503" });
      throw rollback;
    }), (error) => error === rollback);
  } finally {
    await db.end();
  }
});

test("A2-db audit reports upgraded balances and clean fixtures", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { admin, app } = disposableUrls();
  const db = postgres(admin.href, { max: 1 });
  const workspaceId = randomUUID();
  const cleanWorkspace = randomUUID();
  const outgoing = randomUUID();
  const incoming = randomUUID();
  const adjusted = randomUUID();
  const clean = randomUUID();
  try {
    await db`INSERT INTO workspace (id, name, kind, default_currency) VALUES
      (${workspaceId}, 'fixture private workspace', 'shared', 'VND'), (${cleanWorkspace}, 'fixture private workspace', 'shared', 'VND')`;
    await db`INSERT INTO money_account (id, workspace_id, name, currency, opening_balance_minor, balance_minor) VALUES
      (${outgoing}, ${workspaceId}, 'fixture private account', 'VND', 100, 85),
      (${incoming}, ${workspaceId}, 'fixture private account', 'VND', 0, 15),
      (${adjusted}, ${workspaceId}, 'fixture private account', 'VND', 50, 45),
      (${clean}, ${cleanWorkspace}, 'fixture private account', 'VND', 10, 10)`;
    const pair = randomUUID();
    await db`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at,
      created_by_sub, notes, transfer_pair_id, transfer_direction, balance_applied) VALUES
      (${workspaceId}, ${outgoing}, 'transfer', 20, '2026-01-01', 'fixture', 'fixture private note', ${pair}, 'out', true),
      (${workspaceId}, ${incoming}, 'transfer', 20, '2026-01-01', 'fixture', 'fixture private note', ${pair}, 'in', true)`;
    await db`INSERT INTO money_balance_adjustment (workspace_id, account_id, before_minor, delta_minor, after_minor, created_by_sub, source)
      VALUES (${workspaceId}, ${adjusted}, 50, -5, 45, 'fixture', 'manual')`;
    const report = await runAudit(app, workspaceId);
    assert.equal(report.code, 2, report.stderr);
    assert.doesNotMatch(report.stdout + report.stderr, /fixture private/);
    const parsed = JSON.parse(report.stdout);
    const byId = new Map(parsed.accounts.map((row: { accountId: string }) => [row.accountId, row]));
    assert.deepEqual(byId.get(outgoing), { accountId: outgoing, status: "mismatch", storedMinor: "85", expectedMinor: "80", differenceMinor: "5" });
    assert.deepEqual(byId.get(incoming), { accountId: incoming, status: "mismatch", storedMinor: "15", expectedMinor: "20", differenceMinor: "-5" });
    assert.deepEqual(byId.get(adjusted), { accountId: adjusted, status: "ok", storedMinor: "45", expectedMinor: "45", differenceMinor: "0" });
    const matching = await runAudit(app, cleanWorkspace);
    assert.equal(matching.code, 0, matching.stderr);
    assert.equal(JSON.parse(matching.stdout).counts.ok, 1);
    await db`UPDATE money_transaction SET amount_minor = 21 WHERE workspace_id = ${workspaceId} AND account_id = ${incoming}`;
    const malformed = await runAudit(app, workspaceId);
    assert.equal(malformed.code, 2);
    const malformedRows = JSON.parse(malformed.stdout).accounts;
    assert.equal(malformedRows.filter((row: { status: string }) => row.status === "needs_review").length, 2);
    for (const row of malformedRows.filter((row: { accountId: string }) => row.accountId !== adjusted)) {
      assert.deepEqual(row.reasons, ["INVALID_PAIR"]);
      assert.equal(row.differenceMinor, undefined);
    }
  } finally {
    await db`DELETE FROM money_balance_adjustment WHERE workspace_id = ${workspaceId}`;
    await db`DELETE FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    await db`DELETE FROM workspace WHERE id IN (${workspaceId}, ${cleanWorkspace})`;
    await db.end();
  }
});

test("B2 workspace isolation and role grants apply to the three ledger tables", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { admin, app } = disposableUrls();
  const owner = postgres(admin.href, { max: 1 });
  const client = postgres(app.href, { max: 1 });
  const workspaceId = randomUUID();
  const foreign = randomUUID();
  const accountId = randomUUID();
  try {
    await owner`INSERT INTO workspace (id, name, kind) VALUES (${workspaceId}, 'fixture', 'shared'), (${foreign}, 'fixture', 'shared')`;
    await owner`INSERT INTO money_account (id, workspace_id, name) VALUES (${accountId}, ${workspaceId}, 'fixture')`;
    await assert.rejects(client`INSERT INTO money_create_request (workspace_id, user_sub, client_request_id, request_hash, transaction_id)
      VALUES (${workspaceId}, 'fixture', 'test', repeat('a',64), ${randomUUID()})`, { code: "42501" });
    await client.begin(async (tx) => {
      await tx`SELECT set_config('app.workspace_id', ${workspaceId}, true)`;
      await tx`INSERT INTO money_balance_adjustment (workspace_id, account_id, before_minor, delta_minor, after_minor, created_by_sub, source)
        VALUES (${workspaceId}, ${accountId}, 0, 1, 1, 'fixture', 'manual')`;
      await tx`INSERT INTO money_create_request (workspace_id, user_sub, client_request_id, request_hash, transaction_id)
        VALUES (${workspaceId}, 'fixture', 'test', repeat('a',64), ${randomUUID()})`;
      await tx`INSERT INTO investment_statement_source (workspace_id, platform, source_hash, row_type, external_id)
        VALUES (${workspaceId}, 'ctrader', repeat('a',64), 'trade', 'fixture')`;
    });
    for (const table of ["money_balance_adjustment", "money_create_request", "investment_statement_source"]) {
      const [privileges] = await owner`SELECT
        has_table_privilege('money_app', ${table}, 'SELECT') AS can_select,
        has_table_privilege('money_app', ${table}, 'INSERT') AS can_insert,
        has_table_privilege('money_app', ${table}, 'DELETE') AS can_delete,
        has_table_privilege('money_app', ${table}, 'UPDATE') AS can_update,
        has_table_privilege('money_cron', ${table}, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS cron_has_access`;
      assert.deepEqual(privileges, { can_select: true, can_insert: true, can_delete: true, can_update: false, cron_has_access: false });
      assert.equal((await client`SELECT * FROM ${client(table)}`).length, 0);
      assert.equal((await client`DELETE FROM ${client(table)} RETURNING workspace_id`).length, 0);
      await client.begin(async (tx) => {
        await tx`SELECT set_config('app.workspace_id', ${foreign}, true)`;
        assert.equal((await tx`SELECT * FROM ${tx(table)}`).length, 0);
        assert.equal((await tx`DELETE FROM ${tx(table)} RETURNING workspace_id`).length, 0);
        await assert.rejects(tx.savepoint((sp) => sp`UPDATE ${sp(table)} SET workspace_id = ${foreign}`), { code: "42501" });
      });
      await client.begin(async (tx) => {
        await tx`SELECT set_config('app.workspace_id', ${workspaceId}, true)`;
        assert.equal((await tx`DELETE FROM ${tx(table)} RETURNING workspace_id`).length, 1);
      });
    }
    const [unchanged] = await owner`SELECT balance_minor FROM money_account WHERE id = ${accountId}`;
    assert.equal(unchanged.balance_minor, "0");
  } finally {
    await owner`DELETE FROM money_balance_adjustment WHERE workspace_id = ${workspaceId}`;
    await owner`DELETE FROM workspace WHERE id IN (${workspaceId}, ${foreign})`;
    await client.end();
    await owner.end();
  }
});

test("B2 advisory lock leaves workspace FKs free and times out without partial writes", {
  skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1",
}, async () => {
  const { admin, app } = disposableUrls();
  const owner = postgres(admin.href, { max: 1 });
  const other = postgres(app.href, { max: 1 });
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = app.href;
  const { db, runInWorkspace } = await import("../db");
  const { sql } = await import("drizzle-orm");
  const useLegacy = process.env.MONEY_LEDGER_TEST_BASELINE_LOCK === "1";
  const writeInLedger = useLegacy
    ? <T>(workspaceId: string, task: () => Promise<T>) => runInWorkspace(workspaceId, task)
    : (await import("./money-ledger")).withMoneyLedger;
  const workspaceId = randomUUID();
  const accountId = randomUUID();
  let release: (() => void) | undefined;
  const held = new Promise<void>((resolve) => { release = resolve; });
  let locked: (() => void) | undefined;
  const acquired = new Promise<void>((resolve) => { locked = resolve; });
  let first: Promise<unknown> | undefined;
  try {
    await owner`INSERT INTO workspace (id, name, kind) VALUES (${workspaceId}, 'fixture', 'shared')`;
    await owner`INSERT INTO money_account (id, workspace_id, name, currency) VALUES (${accountId}, ${workspaceId}, 'fixture', 'VND')`;
    first = writeInLedger(workspaceId, async () => { locked!(); await held; });
    await Promise.race([acquired, first]);
    await other.begin(async (tx) => {
      await tx`SELECT set_config('lock_timeout', '150ms', true)`;
      await tx`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${workspaceId}, 'fixture', 'member')`;
    });
    await runInWorkspace(workspaceId, async () => {
      await db.execute(sql`SELECT set_config('lock_timeout', '150ms', true)`);
      await assert.rejects(writeInLedger(workspaceId, async () => {
        await db.execute(sql`UPDATE money_account SET balance_minor = 1 WHERE id = ${accountId}`);
      }), { code: "LOCK_TIMEOUT", reason: "LOCK_TIMEOUT", retryable: true });
    });
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${accountId}`)[0].balance_minor, "0");
  } finally {
    release?.();
    await first;
    await owner`DELETE FROM workspace WHERE id = ${workspaceId}`;
    await owner.end();
    await other.end();
    const globals = globalThis as unknown as { __money_pg_client?: ReturnType<typeof postgres>; __money_db_instance?: unknown };
    await globals.__money_pg_client?.end();
    delete globals.__money_pg_client;
    delete globals.__money_db_instance;
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
});

async function withAccountFixture(run: (fixture: {
  owner: ReturnType<typeof postgres>;
  workspaceId: string;
  userSub: string;
}) => Promise<void>) {
  const { admin, app } = disposableUrls();
  const owner = postgres(admin.href, { max: 1 });
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = app.href;
  const workspaceId = randomUUID();
  const userSub = `ledger-fixture-${randomUUID()}`;
  const globals = globalThis as unknown as { __money_pg_client?: ReturnType<typeof postgres>; __money_db_instance?: unknown };
  try {
    await owner`INSERT INTO workspace (id, name, kind, default_currency) VALUES (${workspaceId}, 'fixture', 'shared', 'VND')`;
    await owner`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${workspaceId}, ${userSub}, 'owner')`;
    await run({ owner, workspaceId, userSub });
  } finally {
    await owner`DELETE FROM money_balance_adjustment WHERE workspace_id = ${workspaceId}`;
    await owner`DELETE FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    await owner`DELETE FROM workspace WHERE id = ${workspaceId}`;
    await owner.end();
    await globals.__money_pg_client?.end();
    delete globals.__money_pg_client;
    delete globals.__money_db_instance;
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
}

test("C1 edit name cannot overwrite a deposit and saves only one adjustment", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { applyBalanceDelta } = await import("./money-account-balance");
  const { createMoneyAccount, updateMoneyAccount } = await import("./money-services/accounts");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const context = { workspaceId, userSub };
    const account = await runInWorkspace(workspaceId, () => createMoneyAccount(context, { name: "C1 Fixture", balanceMinor: 100 }));
    await runInWorkspace(workspaceId, (tx) => applyBalanceDelta(tx, workspaceId, account.id, 30));
    const renamed = await runInWorkspace(workspaceId, () => updateMoneyAccount(context, account.id, { name: "Renamed" }));
    assert.equal(renamed.balanceMinor, 130);
    await assert.rejects(runInWorkspace(workspaceId, () => updateMoneyAccount(context, account.id,
      { balanceMinor: 125, expectedBalanceMinor: 100 })), { reason: "STALE_BALANCE" });
    await runInWorkspace(workspaceId, () => updateMoneyAccount(context, account.id, { balanceMinor: 125, expectedBalanceMinor: 130 }));
    await runInWorkspace(workspaceId, () => updateMoneyAccount(context, account.id, { balanceMinor: 125, expectedBalanceMinor: 125 }));
    const [stored] = await owner`SELECT opening_balance_minor, balance_minor FROM money_account WHERE id = ${account.id}`;
    assert.deepEqual(stored, { opening_balance_minor: "100", balance_minor: "125" });
    const adjustments = await owner`SELECT before_minor, delta_minor, after_minor FROM money_balance_adjustment WHERE account_id = ${account.id}`;
    assert.deepEqual([...adjustments], [{ before_minor: "130", delta_minor: "-5", after_minor: "125" }]);
  });
});

test("C2 currency change checks target access and leaves nonzero archived balances intact", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { patchWorkspaceCurrency } = await import("./money-services/workspace-money");
  const { runInWorkspace } = await import("../db");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const other = randomUUID();
    const visitor = randomUUID();
    await owner`INSERT INTO workspace (id, name, kind, default_currency) VALUES (${other}, 'fixture', 'shared', 'EUR')`;
    try {
      await owner`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${workspaceId}, ${visitor}, 'member')`;
      await owner`INSERT INTO money_account (workspace_id, name, currency, opening_balance_minor, balance_minor, archived)
        VALUES (${workspaceId}, 'fixture', 'VND', -50, -50, true)`;
      await assert.rejects(patchWorkspaceCurrency(visitor, { workspaceId, defaultCurrency: "VND" }), { code: "FORBIDDEN" });
      await assert.rejects(patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "USD" }), { reason: "CURRENCY_LOCKED" });
      const noChange = await runInWorkspace(other, () => patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "VND" }));
      assert.equal(noChange.defaultCurrency, "VND");
      assert.equal((await owner`SELECT default_currency FROM workspace WHERE id = ${other}`)[0].default_currency, "EUR");
    } finally {
      await owner`DELETE FROM workspace WHERE id = ${other}`;
    }
  });
});

test("C2-review account creation requires confirmation of funded legacy non-USD currency", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { fetchMoneyBootstrapFromWorkspaceState } = await import("./money-services/bootstrap");
  const { patchWorkspaceCurrency } = await import("./money-services/workspace-money");
  const { runInWorkspace } = await import("../db");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    await owner`UPDATE workspace SET default_currency = NULL WHERE id = ${workspaceId}`;
    const [legacy] = await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor, archived)
      VALUES (${workspaceId}, 'archived legacy', 'VND', 400, true) RETURNING id`;
    const state = { workspaceId, defaultCurrency: null, needsCurrencySetup: true, workspaces: [], defaultWorkspaceId: null };
    const bootstrap = await runInWorkspace(workspaceId, () => fetchMoneyBootstrapFromWorkspaceState(state));
    assert.equal(bootstrap.accounts.filter((account) => account.systemKey).length, 4);

    await assert.rejects(createMoneyAccount(ctx, { name: "New funded account", balanceMinor: 700 }),
      { reason: "MIXED_CURRENCY" });
    assert.equal((await owner`SELECT id FROM money_account WHERE workspace_id = ${workspaceId} AND name = 'New funded account'`).length, 0);
    await assert.rejects(patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "USD" }),
      { reason: "MIXED_CURRENCY" });
    assert.equal((await owner`SELECT default_currency FROM workspace WHERE id = ${workspaceId}`)[0].default_currency, null);

    await patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "VND" });
    const created = await createMoneyAccount(ctx, { name: "New funded account", balanceMinor: 700 });
    assert.equal(created.currency, "VND");
    assert.equal(created.balanceMinor, 700);
    assert.deepEqual((await owner`SELECT DISTINCT currency FROM money_account WHERE workspace_id = ${workspaceId}`)
      .map((row) => row.currency), ["VND"]);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${legacy.id}`)[0].balance_minor, "400");
  });
});

test("C2-review USD account creation and first-use confirmation remain compatible", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { patchWorkspaceCurrency } = await import("./money-services/workspace-money");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    await owner`UPDATE workspace SET default_currency = NULL WHERE id = ${workspaceId}`;
    const ctx = { workspaceId, userSub };
    for (const name of ["First USD account", "Second USD account"]) {
      const account = await createMoneyAccount(ctx, { name, balanceMinor: 500 });
      assert.equal(account.currency, "USD");
      assert.equal(account.balanceMinor, 500);
    }
    assert.equal((await patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "USD" })).defaultCurrency, "USD");
  });
});

test("C2-review imported open position keeps its price currency and converts on close", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { commitInvestmentStatement } = await import("./investment-services/import-statement");
  const { closeInvestmentActivity } = await import("./investment-services/activities");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { patchWorkspaceCurrency } = await import("./money-services/workspace-money");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    await owner`UPDATE workspace SET default_currency = 'USD' WHERE id = ${workspaceId}`;
    const account = await createMoneyAccount({ workspaceId, userSub }, { name: "Zero-balance investment account" });
    const [instrument] = await owner`INSERT INTO investment_instrument (workspace_id, kind, name, symbol, currency, contract_size)
      VALUES (${workspaceId}, 'stocks', 'USD stock fixture', 'UVW', 'USD', 1) RETURNING id`;
    await owner`INSERT INTO investment_instrument (workspace_id, kind, name, symbol, currency, contract_size)
      VALUES (${workspaceId}, 'stocks', 'Empty EUR stock fixture', 'XYZ', 'EUR', 1)`;
    const imported = await commitInvestmentStatement(workspaceId, userSub, {
      platform: "ctrader", source: { brokerOrPlatform: "Fixture", accountNumber: "001" }, moneyAccountId: account.id,
      positions: [{
        externalId: "PID1", symbol: "UVW", kind: "stocks", side: "buy", openTime: "2026-12-14T10:00:00Z",
        activityDate: "2026-12-14", quantity: "1", openPrice: "10", commissionMinor: 100, swapMinor: 0, currency: "USD",
      }],
    });
    assert.equal(imported.importedPositionsCount, 1);
    const [position] = await owner`SELECT id FROM investment_trade_journal WHERE instrument_id = ${instrument.id}`;
    assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 0);

    await patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "VND" });
    const instruments = await owner`SELECT currency FROM investment_instrument WHERE workspace_id = ${workspaceId} ORDER BY symbol`;
    assert.deepEqual(instruments.map((row) => row.currency), ["USD", "EUR"]);
    assert.deepEqual((await owner`SELECT currency, balance_minor FROM money_account WHERE id = ${account.id}`)[0],
      { currency: "VND", balance_minor: "0" });
    await runInWorkspace(workspaceId, () => closeInvestmentActivity(workspaceId, userSub, {
      id: position.id, closePrice: "20", fxRate: 2, activityDate: "2026-12-15",
    }));
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor, "18");
    const [posting] = await owner`SELECT amount_minor, balance_applied FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    assert.deepEqual(posting, { amount_minor: "18", balance_applied: true });
    await assert.rejects(patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "USD" }),
      { reason: "CURRENCY_LOCKED" });
  });
});

test("B1-review workspace cascade removes ledger history while account deletion restricts it", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const [account] = await owner`INSERT INTO money_account (workspace_id, name, currency)
      VALUES (${workspaceId}, 'Adjusted fixture', 'VND') RETURNING id`;
    const [postedAccount] = await owner`INSERT INTO money_account (workspace_id, name, currency)
      VALUES (${workspaceId}, 'Posted fixture', 'VND') RETURNING id`;
    await owner`INSERT INTO money_balance_adjustment (workspace_id, account_id, before_minor, after_minor, delta_minor, created_by_sub, source)
      VALUES (${workspaceId}, ${account.id}, 0, 25, 25, ${userSub}, 'manual')`;
    await owner`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub, balance_applied)
      VALUES (${workspaceId}, ${postedAccount.id}, 'income', 10, now(), ${userSub}, true)`;
    await assert.rejects(owner`DELETE FROM money_account WHERE id = ${account.id}`,
      { constraint_name: "money_balance_adjustment_account_fk" });
    await assert.rejects(owner`DELETE FROM money_account WHERE id = ${postedAccount.id}`,
      { constraint_name: "money_transaction_account_id_money_account_id_fk" });
    await owner`DELETE FROM workspace WHERE id = ${workspaceId}`;
    assert.equal((await owner`SELECT id FROM money_account WHERE workspace_id = ${workspaceId}`).length, 0);
    assert.equal((await owner`SELECT id FROM money_balance_adjustment WHERE workspace_id = ${workspaceId}`).length, 0);
    assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 0);
  });
});

test("C3-review a failed cross-workspace operation restores the request workspace on rollback", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { db, runInWorkspace } = await import("../db");
  const { sql } = await import("drizzle-orm");
  const { withMoneyLedger } = await import("./money-ledger");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const other = randomUUID();
    await owner`INSERT INTO workspace (id, name, kind, default_currency) VALUES (${other}, 'fixture', 'shared', 'VND')`;
    try {
      await owner`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${other}, ${userSub}, 'owner')`;
      await runInWorkspace(workspaceId, async () => {
        const workspaceSetting = async () => {
          const [row] = await db.execute<{ id: string }>(sql`SELECT app_current_workspace_id() AS id`);
          return row.id;
        };
        const businessError = new Error("Fixture operation rejected");
        const runInOther = (run: () => Promise<unknown>) => withMoneyLedger(workspaceId, () =>
          withMoneyLedger(other, async () => {
            assert.equal(await workspaceSetting(), other);
            return run();
          }), [other]);
        await assert.rejects(runInOther(async () => { throw businessError; }), (error) => error === businessError);
        assert.equal(await workspaceSetting(), workspaceId);
        await assert.rejects(runInOther(() => db.execute(sql`SELECT 1 / 0`)),
          (error: Error) => (error.cause as { code?: string } | undefined)?.code === "22012");
        assert.equal(await workspaceSetting(), workspaceId);
      });
    } finally {
      await owner`DELETE FROM workspace WHERE id = ${other}`;
    }
  });
});

test("B1-bootstrap preserves unknown history and seeds zero openings", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { fetchMoneyBootstrapFromWorkspaceState } = await import("./money-services/bootstrap");
  await withAccountFixture(async ({ owner, workspaceId }) => {
    await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor)
      VALUES (${workspaceId}, 'legacy fixture', 'VND', 400)`;
    const state = { workspaceId, defaultCurrency: "VND", needsCurrencySetup: false, workspaces: [], defaultWorkspaceId: null };
    for (const run of [1, 2]) {
      const { accounts } = await runInWorkspace(workspaceId, () => fetchMoneyBootstrapFromWorkspaceState(state));
      const legacy = accounts.find((account) => account.name === "legacy fixture");
      assert.equal(legacy?.openingBalanceMinor, null);
      assert.equal(legacy?.balanceMinor, 400);
      const seeded = accounts.filter((account) => account.systemKey);
      assert.equal(seeded.length, 4, `bootstrap ${run}`);
      assert.ok(seeded.every((account) => account.openingBalanceMinor === 0));
    }
  });
});

test("C3 clones opening values and resets only the target ledger", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { db, runInWorkspace } = await import("../db");
  const { sql } = await import("drizzle-orm");
  const { cloneMoneyWorkspaceApi } = await import("./money-services/workspace-money");
  const { resetWorkspaceData } = await import("./workspace-reset");
  const { resetMoneyWorkspaceData } = await import("./money-reset-workspace");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const target = randomUUID();
    await owner`INSERT INTO workspace (id, name, kind, default_currency) VALUES (${target}, 'fixture', 'shared', 'VND')`;
    await owner`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${target}, ${userSub}, 'owner')`;
    try {
      await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor, opening_balance_minor)
        VALUES (${workspaceId}, 'clone fixture', 'VND', 120, 100)`;
      await runInWorkspace(workspaceId, async () => {
        await cloneMoneyWorkspaceApi(userSub, workspaceId, { targetWorkspaceId: target });
        const [scope] = await db.execute<{ id: string }>(sql`SELECT app_current_workspace_id() AS id`);
        assert.equal(scope.id, workspaceId);
      });
      const [account] = await owner`SELECT id, balance_minor, opening_balance_minor FROM money_account WHERE workspace_id = ${target}`;
      assert.equal(account?.balance_minor, "120");
      assert.equal(account?.opening_balance_minor, "120");
      for (const id of [workspaceId, target]) {
        await owner`INSERT INTO money_create_request (workspace_id, user_sub, client_request_id, request_hash, transaction_id)
          VALUES (${id}, ${userSub}, 'fixture', repeat('a', 64), ${randomUUID()})`;
        await owner`INSERT INTO investment_statement_source (workspace_id, platform, source_hash, row_type, external_id)
          VALUES (${id}, 'ctrader', repeat('a', 64), 'cash', 'fixture')`;
        await owner`INSERT INTO http_idempotency (workspace_id, user_sub, route, key, request_hash, status, expires_at)
          VALUES (${id}, ${userSub}, 'POST /api/investment/import/commit', 'fixture', repeat('a', 64), 'completed', now())`;
      }
      await owner`INSERT INTO money_balance_adjustment
        (workspace_id,account_id,before_minor,delta_minor,after_minor,created_by_sub,source)
        VALUES (${target}, ${account.id}, 120, 1, 121, ${userSub}, 'manual')`;
      await resetMoneyWorkspaceData(target);
      assert.equal((await owner`SELECT workspace_id FROM investment_statement_source WHERE workspace_id = ${target}`).length, 1);
      assert.equal((await owner`SELECT workspace_id FROM money_create_request WHERE workspace_id = ${target}`).length, 0);
      assert.equal((await owner`SELECT workspace_id FROM money_balance_adjustment WHERE workspace_id = ${target}`).length, 0);
      await resetWorkspaceData(target);
      for (const table of ["investment_statement_source", "http_idempotency"]) {
        const rows = await owner`SELECT workspace_id FROM ${owner(table)} WHERE workspace_id IN (${workspaceId}, ${target})`;
        assert.deepEqual(rows.map((row) => row.workspace_id), [workspaceId]);
      }
    } finally {
      await owner`DELETE FROM money_balance_adjustment WHERE workspace_id = ${target}`;
      await owner`DELETE FROM workspace WHERE id = ${target}`;
    }
  });
});

test("B3-graphql-c analytics rejects unsafe individual and aggregate minor units", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { computeMoneyAnalyticsSummary } = await import("./money-services/analytics");
  const { fetchMoneyLookups } = await import("./money-workspace-bootstrap-data");
  await withAccountFixture(async ({ owner, workspaceId }) => {
    const [account] = await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor)
      VALUES (${workspaceId}, 'unsafe fixture', 'VND', 9007199254740993) RETURNING id`;
    await assert.rejects(runInWorkspace(workspaceId, () => fetchMoneyLookups(workspaceId)), { reason: "UNSAFE_STORED_MINOR" });
    const add = async (amount: string) => owner`INSERT INTO money_transaction
      (workspace_id, account_id, kind, amount_minor, created_by_sub, occurred_at)
      VALUES (${workspaceId}, ${account.id}, 'income', ${amount}::bigint, 'fixture', '2026-12-14T10:00:00Z')`;
    const summary = () => runInWorkspace(workspaceId, () => computeMoneyAnalyticsSummary(workspaceId, {
      from: "2026-12-14T00:00:00Z", to: "2026-12-15T00:00:00Z",
    }));
    await add("9007199254740991");
    await add("1");
    await assert.rejects(summary(), { reason: "UNSAFE_STORED_MINOR" });
    await owner`DELETE FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    await add("9007199254740993");
    await add("-9007199254740993");
    await assert.rejects(summary(), { reason: "UNSAFE_STORED_MINOR" });
  });
});

test("D1 reversed ids cannot reverse money and either leg can edit or delete", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const transactions = await import("./money-services/transactions");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    await runInWorkspace(workspaceId, async () => {
      const source = await createMoneyAccount(ctx, { name: "Source fixture", balanceMinor: 500000 });
      const dest = await createMoneyAccount(ctx, { name: "Target fixture", balanceMinor: 0 });
      const created = await transactions.createMoneyTransaction(ctx, {
        accountId: source.id, toAccountId: dest.id, kind: "transfer", amountMinor: 100000,
        occurredAt: "2026-12-14T10:00:00Z", tagNames: ["fixture"],
      });
      const found = await transactions.listMoneyTransactions(workspaceId, {
        accountIds: [dest.id], pageSize: 1, from: "2026-12-14T00:00:00Z", to: "2026-12-15T00:00:00Z",
      });
      assert.equal(found.total, 1);
      const incoming = found.data[0] as unknown as Record<string, unknown>;
      assert.equal(incoming.transferDirection, "in");
      assert.equal(incoming.fromAccountId, source.id);
      assert.equal(incoming.toAccountId, dest.id);
      assert.equal(incoming.transferPairId, created.transferPairId);
      assert.equal((incoming.tagIds as string[]).length, 1);
      await transactions.updateMoneyTransaction(ctx, incoming.id as string, { amountMinor: 120000 });
      const detail = await transactions.getMoneyTransaction(workspaceId, created.id);
      assert.equal(detail?.amountMinor, 120000);
      const { buildWorkspaceBalanceSeries } = await import("./analytics-balance-series");
      assert.deepEqual(await buildWorkspaceBalanceSeries(
        workspaceId, "2026-12-13T00:00:00Z", "2026-12-14T23:59:59Z", [dest.id],
      ), [{ date: "2026-12-13", totalMinor: 0 }, { date: "2026-12-14", totalMinor: 120000 }]);
      const balances = async () => {
        const { db } = await import("../db");
        const { sql } = await import("drizzle-orm");
        const result = await db.execute<{ balance: string }>(sql`
          SELECT balance_minor::text AS balance FROM money_account WHERE workspace_id = ${workspaceId} ORDER BY name
        `);
        return [...result].map((row) => row.balance);
      };
      assert.deepEqual(await balances(), ["380000", "120000"]);
      await transactions.deleteMoneyTransaction(ctx, incoming.id as string);
      assert.deepEqual(await balances(), ["500000", "0"]);
      assert.equal(await transactions.getMoneyTransaction(workspaceId, created.id), null);
    });
    assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 0);
  });
});

test("D4 recurrence retry keeps a single post and rejects old transfer templates", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { generateMoneyRecurrenceOccurrence } = await import("./money-services/recurrence");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const account = await createMoneyAccount(ctx, { name: "Recurrence fixture" });
    const slot = "2026-12-14T10:00:00.000Z";
    const addTemplate = async (kind: "transfer" | "income") => {
      const [row] = await owner`INSERT INTO money_recurrent_template (workspace_id, name, cadence, next_run_at, template)
        VALUES (${workspaceId}, 'fixture', 'monthly', ${slot}, ${owner.json({ accountId: account.id, kind, amountMinor: 20 })})
        RETURNING id`;
      return row.id as string;
    };
    const oldTransfer = await addTemplate("transfer");
    const valid = await addTemplate("income");
    await assert.rejects(generateMoneyRecurrenceOccurrence(ctx, oldTransfer, slot), { reason: "MISSING_DIRECTION" });
    await assert.rejects(generateMoneyRecurrenceOccurrence(ctx, valid), { reason: "MISSING_SLOT" });
    await generateMoneyRecurrenceOccurrence(ctx, valid, slot);
    await assert.rejects(generateMoneyRecurrenceOccurrence(ctx, valid, slot), { reason: "SLOT_CHANGED" });
    const [transaction] = await owner`SELECT balance_applied FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    assert.equal(transaction?.balance_applied, true);
    const [stored] = await owner`SELECT balance_minor FROM money_account WHERE workspace_id = ${workspaceId}`;
    assert.equal(stored.balance_minor, "20");
    const [unchanged] = await owner`SELECT next_run_at FROM money_recurrent_template WHERE id = ${oldTransfer}`;
    assert.equal(unchanged.next_run_at.toISOString(), slot);
  });
});

test("D4 automated and manual recurrence share one posting while the cron role only scans", {
  skip: fixtureMissing || !process.env.DATABASE_MAINTENANCE_URL || process.env.MONEY_LEDGER_TEST_LEGACY === "1",
}, async () => {
  const { db, withBypassRls } = await import("../db");
  const { sql } = await import("drizzle-orm");
  const { withMoneyLedger } = await import("./money-ledger");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { generateMoneyRecurrenceOccurrence, processDueMoneyRecurrenceTemplates } = await import("./money-services/recurrence");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const account = await createMoneyAccount(ctx, { name: "Cron overlap fixture", balanceMinor: 100 });
    const slot = new Date(Date.now() - 60_000).toISOString();
    const [template] = await owner`INSERT INTO money_recurrent_template (workspace_id, name, cadence, next_run_at, template)
      VALUES (${workspaceId}, 'fixture', 'monthly', ${slot}, ${owner.json({ accountId: account.id, kind: "income", amountMinor: 20 })})
      RETURNING id`;
    await withBypassRls(async () => {
      const [identity] = await db.execute(sql`SELECT session_user AS login, current_user AS role`);
      assert.deepEqual({ login: identity.login, role: identity.role }, { login: "money_maintenance", role: "money_cron" });
    });
    const resource = new AsyncResource("fixture automated manual recurrence");
    const key = createHash("sha256").update(`money:ledger:v1:${workspaceId}`).digest();
    let automatic: ReturnType<typeof processDueMoneyRecurrenceTemplates> | undefined;
    let manual: ReturnType<typeof generateMoneyRecurrenceOccurrence> | undefined;
    try {
      await withMoneyLedger(workspaceId, async () => {
        automatic = resource.runInAsyncScope(processDueMoneyRecurrenceTemplates);
        manual = resource.runInAsyncScope(() => generateMoneyRecurrenceOccurrence(ctx, template.id as string, slot));
        void automatic.catch(() => {});
        void manual.catch(() => {});
        const until = Date.now() + 1200;
        let waiting = 0;
        while (waiting < 2 && Date.now() < until) {
          const [row] = await owner`SELECT count(*)::int AS count FROM pg_locks
            WHERE locktype = 'advisory' AND NOT granted AND objsubid = 2
            AND classid = ${String(key.readUInt32BE(0))}::oid AND objid = ${String(key.readUInt32BE(4))}::oid`;
          waiting = row.count;
          if (waiting < 2) await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.equal(waiting, 2, "automatic and manual writers must both wait for the workspace lock");
      });
      const results = await Promise.allSettled([automatic!, manual!]);
      assert.equal(results[0].status, "fulfilled");
      if (results[1].status === "rejected") assert.equal(results[1].reason.reason, "SLOT_CHANGED");
      const [entry] = await owner`SELECT count(*)::int AS count FROM money_transaction WHERE workspace_id = ${workspaceId}`;
      assert.equal(entry.count, 1);
      assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor, "120");
      await assert.rejects(generateMoneyRecurrenceOccurrence(ctx, template.id as string, slot), { reason: "SLOT_CHANGED" });
    } finally {
      await Promise.allSettled([automatic, manual]);
      resource.emitDestroy();
    }
  });
});

test("D4 cross-workspace loan payment takes both ledger locks before loading the installment", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { withMoneyLedger } = await import("./money-ledger");
  const { payInstallmentMoneyAtomic } = await import("./loans-services/pay");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const moneyWorkspaceId = randomUUID();
    await owner`INSERT INTO workspace (id, name, kind, default_currency) VALUES (${moneyWorkspaceId}, 'fixture', 'shared', 'VND')`;
    await owner`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${moneyWorkspaceId}, ${userSub}, 'owner')`;
    const task = new AsyncResource("fixture loan payment");
    try {
      await withMoneyLedger(workspaceId, async () => {
        await assert.rejects(task.runInAsyncScope(() => payInstallmentMoneyAtomic({ workspaceId, userSub }, {
          moneyWorkspaceId, scheduleInstallmentId: randomUUID(), accountId: randomUUID(),
          amountMinor: 20, notes: "fixture", occurredAt: "2026-12-14T10:00:00.000Z",
        })), { reason: "LOCK_TIMEOUT" });
      });
      assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${moneyWorkspaceId}`).length, 0);
    } finally {
      task.emitDestroy();
      await owner`DELETE FROM workspace WHERE id = ${moneyWorkspaceId}`;
    }
  });
});

test("E1 bulk transfer spans insertion chunks and incomplete groups roll back by kind", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { commitMoneyImport } = await import("./money-import");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const a = await createMoneyAccount(ctx, { name: "Source", balanceMinor: 1000 });
    const b = await createMoneyAccount(ctx, { name: "Target" });
    const ordinary = Array.from({ length: 199 }, () => ({ kind: "income", accountId: a.id, amountMinor: 1 }));
    const pair = [
      { accountId: b.id, kind: "transfer", amountMinor: 50, transferGroupId: "cross-chunk", transferDirection: "in", tagNames: ["Pair"] },
      { accountId: a.id, kind: "transfer", amountMinor: 50, transferGroupId: "cross-chunk", transferDirection: "out", tagNames: ["Pair"] },
    ];
    await assert.rejects(runInWorkspace(workspaceId, () =>
      commitMoneyImport(ctx, "transactions", [...ordinary, pair[0]])), { reason: "INVALID_PAIR" });
    assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 0);
    assert.equal((await owner`SELECT id FROM money_tag WHERE workspace_id = ${workspaceId}`).length, 0);
    assert.equal(await runInWorkspace(workspaceId, () =>
      commitMoneyImport(ctx, "transactions", [...ordinary, ...pair])), 201);
    const balances = await owner`SELECT balance_minor FROM money_account WHERE workspace_id = ${workspaceId} ORDER BY name`;
    assert.deepEqual(balances.map((row) => row.balance_minor), ["1149", "50"]);
  });
});

test("E2 export restore counts opening, adjustment, and transfers once", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { createMoneyAccount, updateMoneyAccount } = await import("./money-services/accounts");
  const { createMoneyTransaction } = await import("./money-services/transactions");
  const { exportMoneyAllZip } = await import("./money-export");
  const { commitMoneyImportAll, parseMoneyImportAllZip } = await import("./money-import-all");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const target = randomUUID();
    await owner`INSERT INTO workspace (id,name,kind,default_currency) VALUES (${target}, 'fixture', 'shared', 'VND')`;
    await owner`INSERT INTO workspace_member (workspace_id,user_sub,role) VALUES (${target}, ${userSub}, 'owner')`;
    try {
      const a = await createMoneyAccount(ctx, { name: "A", balanceMinor: 1000 });
      const b = await createMoneyAccount(ctx, { name: "B", balanceMinor: 200 });
      await updateMoneyAccount(ctx, a.id, { balanceMinor: 1130 });
      await createMoneyTransaction(ctx, { accountId: a.id, toAccountId: b.id, kind: "transfer", amountMinor: 250 });
      const archive = await runInWorkspace(workspaceId, () => exportMoneyAllZip(workspaceId));
      const parsed = parseMoneyImportAllZip(new Uint8Array(await archive.arrayBuffer()));
      assert.equal(parsed.ok, true);
      if (!parsed.ok) throw new Error(parsed.error);
      const restored = await runInWorkspace(target, () => commitMoneyImportAll({ workspaceId: target, userSub }, parsed.preview));
      const balances = await owner`SELECT balance_minor, opening_balance_minor FROM money_account WHERE workspace_id = ${target} ORDER BY name`;
      assert.deepEqual(balances.map((row) => row.balance_minor), ["880", "450"]);
      assert.deepEqual(balances.map((row) => row.opening_balance_minor), ["1130", "200"]);
      assert.equal(restored.failedKind, undefined);
    } finally {
      await owner`DELETE FROM money_transaction WHERE workspace_id = ${target}`;
      await owner`DELETE FROM workspace WHERE id = ${target}`;
    }
  });
});

test("E3 investment cash posts and reverses exactly once", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { createMoneyTransaction } = await import("./money-services/transactions");
  const {
    closeInvestmentActivity, createInvestmentActivity, createInvestmentCashMove, deleteInvestmentActivity,
  } = await import("./investment-services/activities");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    await owner`UPDATE workspace SET default_currency = 'USD' WHERE id = ${workspaceId}`;
    const account = await createMoneyAccount({ workspaceId, userSub }, { name: "Cash fixture", balanceMinor: 10000 });
    const [instrument] = await owner`INSERT INTO investment_instrument (workspace_id, kind, name, symbol, currency, money_account_id)
      VALUES (${workspaceId}, 'fx', 'fixture', 'EURUSD', 'USD', ${account.id}) RETURNING id`;
    const args = { instrumentId: instrument.id, moneyAccountId: account.id, feeMinor: 0, activityDate: "2026-12-14" };
    const deposit = await runInWorkspace(workspaceId, () => createInvestmentCashMove(workspaceId, userSub, {
      ...args, type: "deposit", amountMinor: 3000,
    }));
    const balance = async () => (await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor;
    assert.equal(await balance(), "13000");
    const withdrawal = await runInWorkspace(workspaceId, () => createInvestmentCashMove(workspaceId, userSub, {
      ...args, type: "withdraw", amountMinor: 1200,
    }));
    assert.equal(await balance(), "11800");
    const [stored] = await owner`SELECT balance_applied FROM money_transaction WHERE id = ${deposit.id}`;
    assert.equal(stored.balance_applied, true);
    const ordinary = await createMoneyTransaction({ workspaceId, userSub }, {
      accountId: account.id, kind: "income", amountMinor: 100,
    });
    await assert.rejects(runInWorkspace(workspaceId, () => deleteInvestmentActivity(workspaceId, ordinary.id)), /NOT_FOUND|Not found/);
    await runInWorkspace(workspaceId, () => deleteInvestmentActivity(workspaceId, withdrawal.id));
    assert.equal(await balance(), "13100");
    await assert.rejects(runInWorkspace(workspaceId, () => deleteInvestmentActivity(workspaceId, withdrawal.id)), /NOT_FOUND|Not found/);
    assert.equal(await balance(), "13100");

    const open = await runInWorkspace(workspaceId, () => createInvestmentActivity(workspaceId, userSub, {
      ...args, type: "buy", quantity: "2", openPrice: "100",
    }));
    assert.equal(await balance(), "13100");
    const close = () => runInWorkspace(workspaceId, () => closeInvestmentActivity(workspaceId, userSub, {
      id: open.id, closePrice: "130", feeMinor: 0, activityDate: "2026-12-14",
    }));
    const closings = await Promise.allSettled([close(), close()]);
    assert.equal(closings.filter(({ status }) => status === "fulfilled").length, 1);
    assert.equal(await balance(), "19100");
    await runInWorkspace(workspaceId, () => deleteInvestmentActivity(workspaceId, open.id));
    assert.equal(await balance(), "13100");
  });
});

test("F1 GraphQL replay keeps one set of transaction and recurrence effects", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { handleMoneyGraphQL } = await import("./graphql/money-yoga");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { deleteMoneyTransaction } = await import("./money-services/transactions");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const a = await createMoneyAccount(ctx, { name: "Source", balanceMinor: 1000 });
    const b = await createMoneyAccount(ctx, { name: "Target" });
    const send = async (input: object) => {
      const request = new Request("http://localhost/api/graphql", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          query: "mutation ReplayLedger($input: MoneyTransactionCreateInput!) { moneyTransactionCreate(input: $input) }",
          variables: { input },
        }),
      });
      const response = await handleMoneyGraphQL(request, new Headers(), {
        method: "api_key", userSub, workspaceId, apiTokenId: randomUUID(),
        apiTokenAppKey: "money", apiTokenApps: ["money"], scopes: ["read", "write"],
      });
      return response.json();
    };
    const regular = {
      accountId: a.id, amountMinor: 50, kind: "income", clientRequestId: "regular",
      tagNames: ["Alpha", "Beta"], recurrence: { cadence: "monthly" },
    };
    const [first, retry] = await Promise.all([send(regular), send({ ...regular, tagNames: ["Beta", "Alpha"], excludeFromAnalyticsAndBudget: false })]);
    assert.equal(first.errors, undefined, JSON.stringify(first.errors));
    assert.equal(retry.errors, undefined, JSON.stringify(retry.errors));
    const created = first.data.moneyTransactionCreate;
    assert.deepEqual(retry.data.moneyTransactionCreate, created);
    assert.equal(created.tagIds.length, 2);
    const transfer = { accountId: a.id, toAccountId: b.id, kind: "transfer", amountMinor: 100, clientRequestId: "pair" };
    const pairResults = await Promise.all([send(transfer), send(transfer)]);
    assert.equal(pairResults[0].errors, undefined, JSON.stringify(pairResults[0].errors));
    assert.deepEqual(pairResults[0].data, pairResults[1].data);
    assert.equal(pairResults[0].data.moneyTransactionCreate.transferDirection, "out");
    assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 3);
    assert.equal((await owner`SELECT id FROM money_recurrent_template WHERE workspace_id = ${workspaceId}`).length, 1);
    assert.equal((await send({ ...regular, excludeFromAnalyticsAndBudget: true })).errors[0].extensions.reason, "REQUEST_CHANGED");
    assert.ok((await send({ ...regular, clientRequestId: "  " })).errors);
    await deleteMoneyTransaction(ctx, created.id);
    assert.equal((await send(regular)).errors[0].extensions.reason, "REQUEST_DELETED");
    assert.equal((await owner`SELECT client_request_id FROM money_create_request WHERE workspace_id = ${workspaceId}`).length, 2);
  });
});

test("F2 different request IDs and requests without IDs keep separate intentions", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { createMoneyTransaction } = await import("./money-services/transactions");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const account = await createMoneyAccount(ctx, { name: "Fixture" });
    const input = { accountId: account.id, kind: "income", amountMinor: 15 };
    const newTransactions = [];
    for (const clientRequestId of ["first", "second", undefined, undefined]) {
      newTransactions.push(await createMoneyTransaction(ctx, { ...input, clientRequestId }));
    }
    assert.equal(new Set(newTransactions.map((row) => row.id)).size, 4);
    assert.equal((await owner`SELECT client_request_id FROM money_create_request WHERE workspace_id = ${workspaceId}`).length, 2);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor, "60");
  });
});

test("G1 recorded cTrader source rows always skip across files and survive note edits and deletes", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { deleteMoneyTransaction, updateMoneyTransaction } = await import("./money-services/transactions");
  const { commitInvestmentStatement, previewInvestmentStatement } = await import("./investment-services/import-statement");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    await owner`UPDATE workspace SET default_currency = 'USD' WHERE id = ${workspaceId}`;
    const ctx = { workspaceId, userSub };
    const a = await createMoneyAccount(ctx, { name: "A", balanceMinor: 10000 });
    const b = await createMoneyAccount(ctx, { name: "B", balanceMinor: 10000 });
    const row = { externalId: "DID3001", time: "2026-12-14T10:00:00Z", activityDate: "2026-12-14", type: "deposit" as const, amountMinor: 2500, currency: "USD" };
    const source = { brokerOrPlatform: "Fixture Broker", accountNumber: "00123" };
    const input = { platform: "ctrader" as const, source, moneyAccountId: a.id, skipDuplicates: false, cashMoves: [row, row] };
    const results = await Promise.all([
      commitInvestmentStatement(workspaceId, userSub, input),
      commitInvestmentStatement(workspaceId, userSub, {
        ...input, source: { brokerOrPlatform: " fixture  BROKER ", accountNumber: "00123" }, moneyAccountId: b.id, cashMoves: [row],
      }),
    ]);
    assert.equal(results[0].importedCashMovesCount + results[1].importedCashMovesCount, 1);
    assert.equal((await owner`SELECT external_id FROM investment_statement_source WHERE workspace_id = ${workspaceId}`).length, 1);
    const [saved] = await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`;
    await updateMoneyTransaction(ctx, saved.id, { notes: "edited notes" });
    const [instrument] = await owner`INSERT INTO investment_instrument (workspace_id, kind, name, symbol, currency)
      VALUES (${workspaceId}, 'fx', 'history fixture', 'EURUSD', 'USD') RETURNING id`;
    await owner`INSERT INTO investment_trade_journal
      (workspace_id, instrument_id, money_account_id, activity_type, quantity, open_price, activity_date, created_by_sub)
      SELECT ${workspaceId}, ${instrument.id}, ${a.id}, 'buy', 1, 100, '2026-12-14', ${userSub}
      FROM generate_series(1, 5001)`;
    const html = `<!doctype html><html><div class="company-name-style">Fixture Broker</div>
      <table><tr><td>Account : <strong>00123</strong></td><td>Currency : <strong>USD</strong></td></tr></table>
      <table class="dataTable"><tr><td class="title-style">Transactions</td></tr>
      <tr><td>ID</td><td>Time (UTC+0)</td><td>Type</td><td>Amount USD</td></tr>
      <tr><td>DID3001</td><td>14/12/2026 10:00:00</td><td>Deposit</td><td>25.00</td></tr></table></html>`;
    const preview = await runInWorkspace(workspaceId, () => previewInvestmentStatement(workspaceId, html, "ctrader"));
    assert.deepEqual((preview as unknown as Record<string, unknown>).duplicateCashMoveIds, ["DID3001"]);
    await deleteMoneyTransaction(ctx, saved.id);
    assert.equal((await commitInvestmentStatement(workspaceId, userSub, input)).importedCashMovesCount, 0);
    assert.equal((await owner`SELECT external_id FROM investment_statement_source WHERE workspace_id = ${workspaceId}`).length, 1);
    assert.deepEqual((await owner`SELECT balance_minor FROM money_account WHERE workspace_id = ${workspaceId} ORDER BY name`)
      .map((row) => row.balance_minor), ["10000", "10000"]);
  });
});

test("G2 distinct cTrader source scopes and unlabelled rows keep distinct effects", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { commitInvestmentStatement } = await import("./investment-services/import-statement");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    await owner`UPDATE workspace SET default_currency = 'USD' WHERE id = ${workspaceId}`;
    const a = await createMoneyAccount({ workspaceId, userSub }, { name: "Source", balanceMinor: 10000 });
    const row = { externalId: "X1", time: "2026-12-14T10:00:00Z", activityDate: "2026-12-14", type: "deposit" as const, amountMinor: 500, currency: "USD" };
    const input = { platform: "ctrader" as const, moneyAccountId: a.id, cashMoves: [row] };
    await assert.rejects(commitInvestmentStatement(workspaceId, userSub, input), { reason: "MISSING_SOURCE" });
    for (const accountNumber of ["001", "002"]) {
      const result = await commitInvestmentStatement(workspaceId, userSub, { ...input, source: { brokerOrPlatform: "Fixture", accountNumber } });
      assert.equal(result.importedCashMovesCount, 1);
    }
    await assert.rejects(commitInvestmentStatement(workspaceId, userSub, {
      ...input, source: { brokerOrPlatform: "Fixture", accountNumber: "003" }, cashMoves: [{ ...row, currency: "EUR" }],
    }), { reason: "MIXED_CURRENCY" });
    const unlabelled = { ...row, externalId: undefined };
    const unlabelledResult = await commitInvestmentStatement(workspaceId, userSub, { ...input, cashMoves: [unlabelled, unlabelled] });
    assert.equal(unlabelledResult.importedCashMovesCount, 2);
    assert.equal((await owner`SELECT external_id FROM investment_statement_source WHERE workspace_id = ${workspaceId}`).length, 2);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${a.id}`)[0].balance_minor, "12000");
    const trade = {
      externalId: "X1", symbol: "EURUSD", kind: "fx" as const, side: "buy" as const,
      openTime: row.time, closeTime: row.time, activityDate: row.activityDate, quantity: "1",
      openPrice: "1", closePrice: "1.1", commissionMinor: 0, swapMinor: 0, grossPnlMinor: 10, netPnlMinor: 10,
      currency: "USD",
    };
    const mixed = { ...input, source: { brokerOrPlatform: "Fixture", accountNumber: "001" }, trades: [trade] };
    await assert.rejects(commitInvestmentStatement(workspaceId, userSub, {
      ...mixed, excludedExternalIds: ["X1"],
    }), { reason: "INVALID_INPUT" });
    const imported = await commitInvestmentStatement(workspaceId, userSub, {
      ...mixed, excludedRows: [{ type: "cash", externalId: "X1" }],
    });
    assert.equal(imported.importedTradesCount, 1);
    assert.equal(imported.importedCashMovesCount, 0);
    assert.equal((await owner`SELECT row_type FROM investment_statement_source WHERE workspace_id = ${workspaceId} AND row_type = 'trade'`).length, 1);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${a.id}`)[0].balance_minor, "12010");
    const otherWorkspaceId = randomUUID();
    try {
      await owner`INSERT INTO workspace (id, name, kind, default_currency) VALUES (${otherWorkspaceId}, 'source scope fixture', 'shared', 'USD')`;
      await owner`INSERT INTO workspace_member (workspace_id, user_sub, role) VALUES (${otherWorkspaceId}, ${userSub}, 'owner')`;
      const other = await createMoneyAccount({ workspaceId: otherWorkspaceId, userSub }, { name: "Independent source", balanceMinor: 10000 });
      const sameSource = { ...input, source: { brokerOrPlatform: "Fixture", accountNumber: "001" }, moneyAccountId: other.id };
      assert.equal((await commitInvestmentStatement(otherWorkspaceId, userSub, sameSource)).importedCashMovesCount, 1);
      assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${other.id}`)[0].balance_minor, "10500");
      assert.equal((await owner`SELECT external_id FROM investment_statement_source WHERE workspace_id = ${otherWorkspaceId}`).length, 1);
      await assert.rejects(commitInvestmentStatement(workspaceId, userSub, {
        ...sameSource, cashMoves: [{ ...row, externalId: "foreign-target" }],
      }));
      assert.equal((await owner`SELECT external_id FROM investment_statement_source
        WHERE workspace_id = ${workspaceId} AND external_id = 'foreign-target'`).length, 0);
      assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${a.id}`)[0].balance_minor, "12010");
      assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${other.id}`)[0].balance_minor, "10500");
    } finally {
      await owner`DELETE FROM money_transaction WHERE workspace_id = ${otherWorkspaceId}`;
      await owner`DELETE FROM workspace WHERE id = ${otherWorkspaceId}`;
    }
  });
});

test("D2 reads a consistent filtered pair and overlapping edit sees the committed state", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { withMoneyLedger } = await import("./money-ledger");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const transactions = await import("./money-services/transactions");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const from = await createMoneyAccount(ctx, { name: "A", balanceMinor: 500 });
    const to = await createMoneyAccount(ctx, { name: "B" });
    const original = await transactions.createMoneyTransaction(ctx, {
      accountId: from.id, toAccountId: to.id, kind: "transfer", amountMinor: 100,
      occurredAt: "2026-12-14T10:00:00Z", tagNames: ["Snapshot"],
    });
    const read = () => runInWorkspace(workspaceId, () => transactions.listMoneyTransactions(workspaceId, {
      accountIds: [to.id], pageSize: 1, from: "2026-12-14T00:00:00Z", to: "2026-12-15T00:00:00Z",
    }));
    const [incoming] = (await read()).data;
    const resource = new AsyncResource("fixture overlapping edit");
    const key = createHash("sha256").update(`money:ledger:v1:${workspaceId}`).digest();
    const classId = String(key.readUInt32BE(0));
    const objectId = String(key.readUInt32BE(4));
    let pending: ReturnType<typeof transactions.updateMoneyTransaction> | undefined;
    try {
      await withMoneyLedger(workspaceId, async () => {
        await transactions.updateMoneyTransaction(ctx, original.id, { amountMinor: 120 });
        pending = resource.runInAsyncScope(() => transactions.updateMoneyTransaction(ctx, incoming.id, { notes: "second" }));
        void pending.catch(() => {});
        const before = await resource.runInAsyncScope(read);
        assert.equal(before.total, 1);
        assert.equal(before.data[0].amountMinor, 100);
        assert.equal(before.data[0].transferPairId, original.transferPairId);
        assert.equal(before.data[0].tagIds.length, 1);
        const until = Date.now() + 1200;
        let waiting = false;
        while (!waiting && Date.now() < until) {
          const [row] = await owner`SELECT count(*)::int AS count FROM pg_locks
            WHERE locktype = 'advisory' AND NOT granted AND objsubid = 2
            AND classid = ${classId}::oid AND objid = ${objectId}::oid`;
          waiting = row.count > 0;
          if (!waiting) await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.ok(waiting, "second edit must wait for the workspace write lock");
      });
      const after = await pending;
      assert.equal(after?.notes, "second");
      assert.equal(after?.amountMinor, 120);
      assert.equal((await read()).data[0].amountMinor, 120);
      assert.deepEqual((await owner`SELECT balance_minor FROM money_account WHERE workspace_id = ${workspaceId} ORDER BY name`)
        .map((row) => row.balance_minor), ["380", "120"]);
    } finally {
      await pending?.catch(() => {});
      resource.emitDestroy();
    }
  });
});

test("D2 edit-delete, delete-delete, reversed transfers, and rollback preserve each account", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { withMoneyLedger } = await import("./money-ledger");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const transactions = await import("./money-services/transactions");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const a = await createMoneyAccount(ctx, { name: "A", balanceMinor: 500 });
    const b = await createMoneyAccount(ctx, { name: "B", balanceMinor: 500 });
    const c = await createMoneyAccount(ctx, { name: "C", balanceMinor: 500 });
    const balances = async () => (await owner`SELECT balance_minor FROM money_account WHERE workspace_id = ${workspaceId} ORDER BY name`)
      .map((row) => row.balance_minor);
    const create = () => transactions.createMoneyTransaction(ctx, { accountId: a.id, toAccountId: b.id, kind: "transfer", amountMinor: 100 });
    const resource = new AsyncResource("fixture transfer race matrix");
    const overlap = async (first: () => Promise<unknown>, second: () => Promise<unknown>) => {
      let pending: Promise<unknown> | undefined;
      await withMoneyLedger(workspaceId, async () => {
        await first();
        pending = resource.runInAsyncScope(second);
        void pending.catch(() => {});
        const key = createHash("sha256").update(`money:ledger:v1:${workspaceId}`).digest();
        const until = Date.now() + 1200;
        let waiting = false;
        while (!waiting && Date.now() < until) {
          const [row] = await owner`SELECT count(*)::int AS count FROM pg_locks
            WHERE locktype = 'advisory' AND NOT granted AND objsubid = 2
            AND classid = ${String(key.readUInt32BE(0))}::oid AND objid = ${String(key.readUInt32BE(4))}::oid`;
          waiting = row.count > 0;
          if (!waiting) await new Promise((resolve) => setTimeout(resolve, 10));
        }
        assert.ok(waiting, "second writer must wait for the workspace lock");
      });
      return pending;
    };
    try {
      const edited = await create();
      await overlap(
        () => transactions.updateMoneyTransaction(ctx, edited.id, { amountMinor: 120 }),
        () => transactions.deleteMoneyTransaction(ctx, edited.id),
      );
      assert.deepEqual(await balances(), ["500", "500", "500"]);
      const deleted = await create();
      assert.equal(await overlap(
        async () => {
          await transactions.deleteMoneyTransaction(ctx, deleted.id);
          const snapshot = await resource.runInAsyncScope(() => runInWorkspace(workspaceId, () =>
            transactions.listMoneyTransactions(workspaceId, { accountIds: [b.id], pageSize: 1 })));
          assert.equal(snapshot.total, 1);
          assert.equal(snapshot.data[0].amountMinor, 100);
          assert.equal(snapshot.data[0].transferPairId, deleted.transferPairId);
          assert.equal(snapshot.data[0].fromAccountId, a.id);
          assert.equal(snapshot.data[0].toAccountId, b.id);
        },
        () => transactions.deleteMoneyTransaction(ctx, deleted.id),
      ), false);
      assert.deepEqual(await balances(), ["500", "500", "500"]);
      const afterDelete = await runInWorkspace(workspaceId, () => transactions.listMoneyTransactions(workspaceId, { accountIds: [b.id], pageSize: 1 }));
      assert.equal(afterDelete.total, 0);
      assert.deepEqual(afterDelete.data, []);
      const missing = await create();
      await assert.rejects(overlap(
        () => transactions.deleteMoneyTransaction(ctx, missing.id),
        () => transactions.updateMoneyTransaction(ctx, missing.id, { amountMinor: 120 }),
      ), { reason: "NOT_FOUND" });
      assert.deepEqual(await balances(), ["500", "500", "500"]);
      const [out, back] = await Promise.all([
        create(),
        transactions.createMoneyTransaction(ctx, { accountId: b.id, toAccountId: a.id, kind: "transfer", amountMinor: 70 }),
      ]);
      assert.deepEqual(await balances(), ["470", "530", "500"]);
      await transactions.updateMoneyTransaction(ctx, out.id, { accountId: c.id, toAccountId: a.id, amountMinor: 120 });
      assert.deepEqual(await balances(), ["690", "430", "380"]);
      await assert.rejects(withMoneyLedger(workspaceId, async () => {
        await transactions.updateMoneyTransaction(ctx, out.id, { amountMinor: 150 });
        throw new Error("injected after pair write");
      }), /injected after pair write/);
      assert.deepEqual(await balances(), ["690", "430", "380"]);
      const triggerName = `ledger_fixture_${randomUUID().replaceAll("-", "")}`;
      try {
        await owner.unsafe(`CREATE FUNCTION pg_temp.${triggerName}() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            IF NEW.workspace_id = '${workspaceId}'::uuid AND NEW.transfer_direction = 'in' AND NEW.amount_minor = 151 THEN
              RAISE EXCEPTION 'injected incoming leg failure';
            END IF;
            RETURN NEW;
          END $$`);
        await owner.unsafe(`CREATE TRIGGER ${triggerName} BEFORE UPDATE ON money_transaction FOR EACH ROW EXECUTE FUNCTION pg_temp.${triggerName}()`);
        await assert.rejects(transactions.updateMoneyTransaction(ctx, out.id, { amountMinor: 151 }), (error: unknown) => {
          assert.ok(error instanceof Error && error.cause instanceof Error);
          assert.match(error.cause.message, /injected incoming leg failure/);
          return true;
        });
        assert.deepEqual(await balances(), ["690", "430", "380"]);
        assert.deepEqual((await owner`SELECT amount_minor FROM money_transaction
          WHERE workspace_id = ${workspaceId} AND transfer_pair_id = ${out.transferPairId}`).map((row) => row.amount_minor), ["120", "120"]);
      } finally {
        await owner.unsafe(`DROP TRIGGER IF EXISTS ${triggerName} ON money_transaction`);
      }
      await transactions.deleteMoneyTransaction(ctx, out.id);
      await transactions.deleteMoneyTransaction(ctx, back.id);
      assert.deepEqual(await balances(), ["500", "500", "500"]);
      assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 0);
    } finally {
      resource.emitDestroy();
    }
  });
});

test("B3-export-e unsafe stored minor units send no partial file", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { exportMoneyAllZip } = await import("./money-export");
  await withAccountFixture(async ({ owner, workspaceId }) => {
    await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor)
      VALUES (${workspaceId}, 'unsafe export fixture', 'VND', 9007199254740993)`;
    await assert.rejects(exportMoneyAllZip(workspaceId), { reason: "UNSAFE_STORED_MINOR" });
  });
});

test("C2 and C2-posting first ledger activity and currency changes serialize in either order", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { withMoneyLedger } = await import("./money-ledger");
  const { createMoneyAccount, updateMoneyAccount } = await import("./money-services/accounts");
  const { createMoneyTransaction } = await import("./money-services/transactions");
  const { patchWorkspaceCurrency } = await import("./money-services/workspace-money");
  for (const kind of ["adjustment", "transaction"] as const) {
    for (const currencyFirst of [false, true]) {
      await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
        const ctx = { workspaceId, userSub };
        const account = await createMoneyAccount(ctx, { name: "Currency race fixture" });
        const activity = () => kind === "adjustment"
          ? updateMoneyAccount(ctx, account.id, { balanceMinor: 25, expectedBalanceMinor: 0 })
          : createMoneyTransaction(ctx, { accountId: account.id, kind: "income", amountMinor: 25 });
        const changeCurrency = () => patchWorkspaceCurrency(userSub, { workspaceId, defaultCurrency: "USD" });
        const waiter = new AsyncResource("fixture first activity race");
        let result: Promise<unknown> | undefined;
        try {
          await withMoneyLedger(workspaceId, async () => {
            result = waiter.runInAsyncScope<Promise<unknown>>(currencyFirst ? activity : changeCurrency);
            void result.catch(() => {});
            const key = createHash("sha256").update(`money:ledger:v1:${workspaceId}`).digest();
            const until = Date.now() + 1200;
            let waiting = false;
            while (!waiting && Date.now() < until) {
              const [row] = await owner`SELECT count(*)::int AS count FROM pg_locks
                WHERE locktype = 'advisory' AND NOT granted AND objsubid = 2
                AND classid = ${String(key.readUInt32BE(0))}::oid AND objid = ${String(key.readUInt32BE(4))}::oid`;
              waiting = row.count > 0;
              if (!waiting) await new Promise((resolve) => setTimeout(resolve, 10));
            }
            assert.ok(waiting, `${kind}: the second activity must wait on the workspace lock`);
            await (currencyFirst ? changeCurrency() : activity());
          });
          assert.ok(result);
          if (currencyFirst) await result;
          else await assert.rejects(result, { reason: "CURRENCY_LOCKED" });
          const [stored] = await owner`SELECT a.currency, a.balance_minor, w.default_currency
            FROM money_account a JOIN workspace w ON w.id = a.workspace_id WHERE a.id = ${account.id}`;
          const expectedCurrency = currencyFirst ? "USD" : "VND";
          assert.deepEqual(stored, { currency: expectedCurrency, balance_minor: "25", default_currency: expectedCurrency });
        } finally {
          await result?.catch(() => {});
          waiter.emitDestroy();
        }
      });
    }
  }
});

test("B3-graphql-c safe scalar inputs, account and budget values, and read-only currency token", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { handleMoneyGraphQL } = await import("./graphql/money-yoga");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    async function execute(query: string, variables?: object, writable = true) {
      const req = new Request("http://localhost/api/graphql", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ query, variables }),
      });
      return (await handleMoneyGraphQL(req, new Headers(), {
        method: "api_key", userSub, workspaceId, apiTokenId: randomUUID(),
        apiTokenAppKey: "money", apiTokenApps: ["money"], scopes: writable ? ["read", "write"] : ["read"],
      })).json();
    }
    const create = "mutation Create($input: MoneyAccountCreateInput!) { moneyAccountCreate(input: $input) }";
    const created = await execute(create, { input: { name: "Scalar fixture", balanceMinor: "3000000000" } });
    assert.equal(created.errors, undefined, JSON.stringify(created.errors));
    assert.equal(created.data.moneyAccountCreate.balanceMinor, 3_000_000_000);
    const id = created.data.moneyAccountCreate.id;
    const changed = await execute(`mutation Edit($id: ID!) {
      moneyAccountUpdate(id: $id, input: { balanceMinor: 3000000001, expectedBalanceMinor: "3000000000" })
    }`, { id });
    assert.equal(changed.errors, undefined, JSON.stringify(changed.errors));
    assert.equal(changed.data.moneyAccountUpdate.balanceMinor, 3_000_000_001);
    const budget = await execute(`mutation {
      moneyBudgetCreate(input: { scopeType: "workspace", limitAmountMinor: 3000000000 })
    }`);
    assert.equal(budget.errors, undefined, JSON.stringify(budget.errors));
    assert.equal(budget.data.moneyBudgetCreate.limitAmountMinor, 3_000_000_000);
    for (const balanceMinor of ["+1", " 1", "01", "9007199254740992", 1.5, false, [1]]) {
      const invalid = await execute(create, { input: { name: "Invalid scalar fixture", balanceMinor } });
      assert.ok(invalid.errors?.length, `must reject ${JSON.stringify(balanceMinor)}`);
    }
    const float = await execute('mutation { moneyAccountCreate(input: { name: "Invalid", balanceMinor: 1.0 }) }');
    assert.ok(float.errors?.length);
    const currency = await execute(`mutation Currency($workspaceId: ID!) {
      moneyWorkspaceCurrency(workspaceId: $workspaceId, defaultCurrency: "VND") { defaultCurrency }
    }`, { workspaceId }, false);
    assert.equal(currency.errors?.[0]?.extensions?.code, "FORBIDDEN");
    assert.equal((await owner`SELECT id FROM money_account WHERE workspace_id = ${workspaceId}`).length, 1);
  });
});

test("B3-read-d transaction detail, list, and balance series reject the whole unsafe result", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { runInWorkspace } = await import("../db");
  const { getMoneyTransaction, listMoneyTransactions } = await import("./money-services/transactions");
  const { buildWorkspaceBalanceSeries } = await import("./analytics-balance-series");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const [account] = await owner`INSERT INTO money_account (workspace_id, name, currency, balance_minor)
      VALUES (${workspaceId}, 'Boundary fixture', 'VND', 0) RETURNING id`;
    const from = "2026-12-14T00:00:00Z";
    const to = "2026-12-15T00:00:00Z";
    const [entry] = await owner`INSERT INTO money_transaction (workspace_id, account_id, kind, amount_minor, occurred_at, created_by_sub)
      VALUES (${workspaceId}, ${account.id}, 'income', -9007199254740993, '2026-12-14T10:00:00Z', ${userSub}) RETURNING id`;
    await runInWorkspace(workspaceId, async () => {
      await assert.rejects(getMoneyTransaction(workspaceId, entry.id), { reason: "UNSAFE_STORED_MINOR" });
      await assert.rejects(listMoneyTransactions(workspaceId, { from, to }), { reason: "UNSAFE_STORED_MINOR" });
      await assert.rejects(buildWorkspaceBalanceSeries(workspaceId, from, to), { reason: "UNSAFE_STORED_MINOR" });
    });
  });
});

test("D4 failure after loan posting rolls back the entry, balance, and installment", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { db, runInWorkspace } = await import("../db");
  const { sql } = await import("drizzle-orm");
  const { createMoneyAccount } = await import("./money-services/accounts");
  const { payInstallmentMoneyAtomic } = await import("./loans-services/pay");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const account = await createMoneyAccount(ctx, { name: "Loan balance fixture", balanceMinor: 1000 });
    const [loan] = await owner`INSERT INTO loan
      (workspace_id, name, currency, principal_minor, annual_rate_bps, term_months, start_date, due_day_of_month, payment_minor)
      VALUES (${workspaceId}, 'fixture loan', 'VND', 100, 0, 1, '2026-12-01', 14, 100) RETURNING id`;
    const [installment] = await owner`INSERT INTO loan_schedule_installment
      (loan_id, installment_number, due_date, payment_minor, principal_minor, interest_minor, balance_after_minor)
      VALUES (${loan.id}, 1, '2026-12-14', 100, 100, 0, 0) RETURNING id`;
    await owner`INSERT INTO loan_installment_status (schedule_installment_id) VALUES (${installment.id})`;
    const pay = () => payInstallmentMoneyAtomic(ctx, {
      moneyWorkspaceId: workspaceId, accountId: account.id, scheduleInstallmentId: installment.id,
      amountMinor: 100, notes: "Fixture installment", occurredAt: "2026-12-14T10:00:00.000Z",
    });
    await assert.rejects(runInWorkspace(workspaceId, async () => {
      const posted = await pay();
      const [inside] = await db.execute<{ status: string; money_transaction_id: string }>(sql`
        SELECT status, money_transaction_id FROM loan_installment_status WHERE schedule_installment_id = ${installment.id}
      `);
      assert.deepEqual(inside, { status: "paid", money_transaction_id: posted.moneyTransactionId });
      throw new Error("Fixture failure after posting");
    }), /Fixture failure after posting/);
    assert.equal((await owner`SELECT id FROM money_transaction WHERE workspace_id = ${workspaceId}`).length, 0);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor, "1000");
    const [status] = await owner`SELECT status, money_transaction_id FROM loan_installment_status WHERE schedule_installment_id = ${installment.id}`;
    assert.deepEqual(status, { status: "pending", money_transaction_id: null });
    const retry = await pay();
    assert.equal((await owner`SELECT balance_applied FROM money_transaction WHERE id = ${retry.moneyTransactionId}`)[0].balance_applied, true);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor, "900");
  });
});

test("C3 reversing two concurrent clones keeps scope and skips source request keys", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { db, runInWorkspace } = await import("../db");
  const { sql } = await import("drizzle-orm");
  const { cloneMoneyWorkspaceApi } = await import("./money-services/workspace-money");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const other = randomUUID();
    await owner`INSERT INTO workspace (id,name,kind,default_currency) VALUES (${other}, 'fixture', 'shared', 'VND')`;
    await owner`INSERT INTO workspace_member (workspace_id,user_sub,role) VALUES (${other}, ${userSub}, 'owner')`;
    try {
      for (const [id, amount] of [[workspaceId, 100], [other, 200]] as const) {
        await owner`INSERT INTO money_account (workspace_id,name,currency,balance_minor,opening_balance_minor)
          VALUES (${id}, 'clone race fixture', 'VND', ${amount}, ${amount})`;
      }
      await owner`INSERT INTO money_create_request (workspace_id,user_sub,client_request_id,request_hash,transaction_id)
        VALUES (${workspaceId}, ${userSub}, 'kept at source', repeat('a', 64), ${randomUUID()})`;
      const copy = (source: string, target: string) => runInWorkspace(source, async () => {
        await cloneMoneyWorkspaceApi(userSub, source, { targetWorkspaceId: target });
        const [scope] = await db.execute<{ id: string }>(sql`SELECT app_current_workspace_id() AS id`);
        assert.equal(scope.id, source);
      });
      await Promise.all([copy(workspaceId, other), copy(other, workspaceId)]);
      const values = await owner`SELECT workspace_id, balance_minor, opening_balance_minor FROM money_account WHERE workspace_id IN (${workspaceId}, ${other})`;
      assert.equal(values.length, 5);
      assert.ok(values.every((row) => row.balance_minor === row.opening_balance_minor));
      assert.deepEqual((await owner`SELECT workspace_id FROM money_create_request WHERE workspace_id IN (${workspaceId}, ${other})`)
        .map((row) => row.workspace_id), [workspaceId]);
    } finally {
      await owner`DELETE FROM workspace WHERE id = ${other}`;
    }
  });
});

test("F1 failed creation rolls back tags and recurrence before an identical replay", { skip: fixtureMissing || process.env.MONEY_LEDGER_TEST_LEGACY === "1" }, async () => {
  const { createMoneyAccount, updateMoneyAccount } = await import("./money-services/accounts");
  const { createMoneyTransaction } = await import("./money-services/transactions");
  await withAccountFixture(async ({ owner, workspaceId, userSub }) => {
    const ctx = { workspaceId, userSub };
    const account = await createMoneyAccount(ctx, { name: "Fixture full balance", balanceMinor: Number.MAX_SAFE_INTEGER });
    const input = {
      accountId: account.id, kind: "income", amountMinor: 1, clientRequestId: "after rollback",
      tagNames: ["Fixture rollback tag"], recurrence: { cadence: "monthly" },
    };
    await assert.rejects(createMoneyTransaction(ctx, input), { reason: "INVALID_MINOR" });
    for (const table of ["money_create_request", "money_transaction", "money_tag", "money_recurrent_template"]) {
      assert.equal((await owner`SELECT workspace_id FROM ${owner(table)} WHERE workspace_id = ${workspaceId}`).length, 0);
    }
    await updateMoneyAccount(ctx, account.id, { balanceMinor: 0 });
    const first = await createMoneyTransaction(ctx, input);
    assert.equal((await createMoneyTransaction(ctx, input)).id, first.id);
    assert.equal((await owner`SELECT balance_minor FROM money_account WHERE id = ${account.id}`)[0].balance_minor, "1");
  });
});

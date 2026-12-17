import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { sql } from "drizzle-orm";
import { jsonb, pgTable, timestamp } from "drizzle-orm/pg-core";
import { db, withBypassRls } from "./index";

test("db client configures infer: true, prepare: false, and identity transparentParser behavior on postgres@4.3.0", () => {
  const childScript = `
    import assert from "node:assert/strict";
    import { db } from "./db/index.ts";

    void db.select;
    const client = globalThis.__money_pg_client;
    assert.ok(client, "expected globalThis.__money_pg_client to be initialized");
    assert.equal(client.options.infer, true);
    assert.equal(client.options.prepare, false);
    assert.equal(client.options.parsers["1184"]("2026-12-16T00:00:00Z"), "2026-12-16T00:00:00Z");
    assert.equal(client.options.parsers["1082"]("2026-12-16"), "2026-12-16");
    assert.equal(client.options.serializers["1184"]("2026-12-16T00:00:00Z"), "2026-12-16T00:00:00Z");
    assert.equal(client.options.serializers["114"]('{"ok":true}'), '{"ok":true}');
    assert.equal(client.options.serializers["3802"]('{"ok":true}'), '{"ok":true}');
  `;

  const env = { ...process.env };
  env.DATABASE_URL = "postgres://money_app:postgres@127.0.0.1:59999/money_ledger_test";
  delete env.DATABASE_MAINTENANCE_URL;

  const res = spawnSync(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", childScript],
    {
      cwd: process.cwd(),
      env,
      encoding: "utf8",
    },
  );

  assert.equal(
    res.status,
    0,
    `child exited with ${res.status}\nstdout:\n${res.stdout}\nstderr:\n${res.stderr}`,
  );
});

const liveDbUrl = process.env.DATABASE_URL;
const liveMaintUrl = process.env.DATABASE_MAINTENANCE_URL;

function assertLocalDisposableUrl(rawUrl: string | undefined, label: string) {
  assert.ok(rawUrl, `${label} must be set`);
  const parsed = new URL(rawUrl);
  assert.ok(
    parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost",
    `${label} must target localhost/127.0.0.1, got ${parsed.hostname}`,
  );
}

test(
  "db handles raw explicit-cast queries, mapped timestamp/jsonb Date/object round-trips, and unbound maintenance options",
  {
    skip:
      !(liveDbUrl && liveMaintUrl) &&
      "requires disposable PostgreSQL DATABASE_URL and DATABASE_MAINTENANCE_URL",
  },
  async () => {
    assertLocalDisposableUrl(liveDbUrl, "DATABASE_URL");
    assertLocalDisposableUrl(liveMaintUrl, "DATABASE_MAINTENANCE_URL");

    const globals = globalThis as unknown as {
      __money_pg_client?: { end: () => Promise<void> };
      __money_db_instance?: unknown;
      __money_maintenance_db_instance?: {
        $client: {
          options: { infer?: boolean; prepare?: boolean };
          end: () => Promise<void>;
        };
      };
    };

    try {
      const iso = "2026-12-16T00:00:00.000Z";
      const [raw] = await db.execute<{
        ts: unknown;
        d: unknown;
        b: unknown;
        n: unknown;
        j: unknown;
      }>(
        sql`SELECT ${iso}::timestamptz AS ts, '2026-12-16'::date AS d, true AS b, '9007199254740993'::int8 AS n, ${JSON.stringify({ ok: true })}::jsonb AS j`,
      );
      assert.equal(typeof raw.ts, "string");
      assert.equal(new Date(raw.ts as string).toISOString(), iso);
      assert.equal(raw.d, "2026-12-16");
      assert.equal(raw.b, true);
      assert.equal(raw.n, "9007199254740993");
      assert.deepEqual(raw.j, { ok: true });

      const tempTable = pgTable("pg_temp_drizzle_roundtrip", {
        ts: timestamp("ts", { withTimezone: true }).notNull(),
        payload: jsonb("payload").$type<{ ok: boolean }>().notNull(),
      });
      const expectedDate = new Date(iso);
      const expectedObj = { ok: true };
      const [mapped] = await db.transaction(async (tx) => {
        await tx.execute(
          sql`CREATE TEMP TABLE pg_temp_drizzle_roundtrip (ts timestamptz NOT NULL, payload jsonb NOT NULL) ON COMMIT DROP`,
        );
        return tx
          .insert(tempTable)
          .values({ ts: expectedDate, payload: expectedObj })
          .returning();
      });
      assert.ok(mapped.ts instanceof Date);
      assert.equal(mapped.ts.toISOString(), iso);
      assert.deepEqual(mapped.payload, expectedObj);

      await withBypassRls(async () => {
        await db.execute(sql`SELECT 1`);
      });
      const maintClient = globals.__money_maintenance_db_instance?.$client;
      assert.ok(maintClient, "expected globalThis.__money_maintenance_db_instance.$client");
      assert.equal(maintClient.options.infer, true);
      assert.equal(maintClient.options.prepare, false);
    } finally {
      await globals.__money_pg_client?.end().catch(() => undefined);
      await globals.__money_maintenance_db_instance?.$client.end().catch(() => undefined);
      delete globals.__money_pg_client;
      delete globals.__money_db_instance;
      delete globals.__money_maintenance_db_instance;
    }
  },
);

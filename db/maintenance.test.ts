import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "drizzle-orm";
import { db, withBypassRls } from "./index";

test("maintenance requires its own connection configuration", async () => {
  const maintenanceUrl = process.env.DATABASE_MAINTENANCE_URL;
  const webUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_MAINTENANCE_URL;
  delete process.env.DATABASE_URL;
  try {
    await assert.rejects(
      withBypassRls(async () => assert.fail("maintenance callback ran")),
      /DATABASE_MAINTENANCE_URL is not set/,
    );
    const sharedUrl = "postgres://money_app@localhost/money";
    process.env.DATABASE_URL = sharedUrl;
    process.env.DATABASE_MAINTENANCE_URL = sharedUrl;
    await assert.rejects(
      withBypassRls(async () => assert.fail("maintenance callback ran")),
      /must use a separate money_maintenance login/,
    );
  } finally {
    if (maintenanceUrl === undefined) delete process.env.DATABASE_MAINTENANCE_URL;
    else process.env.DATABASE_MAINTENANCE_URL = maintenanceUrl;
    if (webUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = webUrl;
  }
});

const webTestUrl = process.env.TEST_RECURRENCE_DATABASE_URL;
const maintenanceTestUrl = process.env.TEST_MAINTENANCE_DATABASE_URL;

test("web and maintenance credentials have separate roles and scoped privileges", {
  skip: !(webTestUrl && maintenanceTestUrl) && "requires a migrated disposable PostgreSQL database",
}, async () => {
  assert.ok(webTestUrl);
  assert.ok(maintenanceTestUrl);
  process.env.DATABASE_URL = webTestUrl;
  process.env.DATABASE_MAINTENANCE_URL = maintenanceTestUrl;
  const [web] = await db.execute(sql`
    SELECT current_user AS role, pg_has_role(current_user, 'money_cron', 'SET') AS can_bypass
  `);
  assert.equal(web.role, "money_app");
  assert.equal(web.can_bypass, false);
  const [maintenance] = await withBypassRls(() => db.execute(sql`
    SELECT current_user AS role, session_user AS login,
      has_table_privilege(current_user, 'money_recurrent_template', 'SELECT') AS can_scan,
      has_table_privilege(current_user, 'money_transaction', 'SELECT') AS can_read_transactions
  `));
  assert.equal(maintenance.role, "money_cron");
  assert.equal(maintenance.login, "money_maintenance");
  assert.equal(maintenance.can_scan, true);
  assert.equal(maintenance.can_read_transactions, false);
});

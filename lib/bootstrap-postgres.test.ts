import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import postgres from "postgres";
import { ensureUserBootstrap } from "./bootstrap";

const adminUrl = process.env.BOOTSTRAP_TEST_ADMIN_URL;
test("the restricted web login can seed a new personal workspace", {
  skip: adminUrl ? false : "requires a disposable migrated PostgreSQL database",
}, async () => {
  const admin = postgres(adminUrl!, { max: 1 });
  const userSub = `bootstrap-test:${randomUUID()}`;
  try {
    await ensureUserBootstrap(userSub);
    const [row] = await admin`select w.id, count(c.id)::int as category_count
      from workspace w join money_category c on c.workspace_id = w.id
      where w.owned_by_user_sub = ${userSub} group by w.id`;
    assert.ok(row.category_count > 0);
  } finally {
    await admin`delete from workspace where owned_by_user_sub = ${userSub}`;
    await admin.end();
  }
});

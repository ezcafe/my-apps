import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

for (const file of ["docker-compose.yml", "docker-compose-db.yml"]) {
  test(`${file} waits for the final PostgreSQL server`, () => {
    const compose = readFileSync(file, "utf8");
    assert.match(compose, /image: postgres:18(?:-[\w-]+)?\s/);
    assert.match(compose, /pg_isready -h 127\.0\.0\.1 .*POSTGRES_USER.*POSTGRES_DB/);
    assert.match(compose, /money_pg_data:\/var\/lib\/postgresql\s/);
  });
}

test("the app waits for role passwords to be applied to existing PostgreSQL volumes", () => {
  const compose = readFileSync("docker-compose.yml", "utf8");
  const sync = compose.split("\n  sync-db-passwords:\n")[1]?.split("\n  app:\n")[0] ?? "";
  assert.match(sync, /PGHOST: db/);
  assert.match(sync, /postgres-role-passwords\.sh/);
  assert.match(sync, /migrate:\s+condition: service_completed_successfully/);
  const app = compose.split("\n  app:\n")[1] ?? "";
  assert.match(app, /sync-db-passwords:\s+condition: service_completed_successfully/);
});

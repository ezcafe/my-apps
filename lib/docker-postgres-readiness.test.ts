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

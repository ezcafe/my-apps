import assert from "node:assert/strict";
import { test } from "node:test";
import { moneyAnalyticsSqlTimezone } from "./money-analytics-timezone";

test("maps the legacy browser timezone to the PostgreSQL timezone", () => {
  assert.equal(moneyAnalyticsSqlTimezone("Asia/Saigon"), "Asia/Ho_Chi_Minh");
  assert.equal(moneyAnalyticsSqlTimezone("Asia/Ho_Chi_Minh"), "Asia/Ho_Chi_Minh");
  assert.equal(moneyAnalyticsSqlTimezone("America/New_York"), "America/New_York");
  assert.equal(moneyAnalyticsSqlTimezone(null), "UTC");
});

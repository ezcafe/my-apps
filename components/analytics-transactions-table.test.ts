import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

const tableSrc = readFileSync(
  resolve("components/analytics-transactions-table.tsx"),
  "utf8",
);

describe("AnalyticsTransactionsTable compact amounts and date/time grouping", () => {
  it("uses formatCompactMinor with title={formatMinor(...)} in desktop and mobile rows", () => {
    const compactMatches = tableSrc.match(/formatCompactMinor\(/g) ?? [];
    assert.ok(compactMatches.length >= 2, "expected formatCompactMinor in both desktop and mobile rows");

    const titleMatches = tableSrc.match(/title=\{formatMinor\(/g) ?? [];
    assert.ok(titleMatches.length >= 2, "expected title={formatMinor(...)} in both desktop and mobile rows");

    // Ensure no bare formatMinor display calls remain outside title=
    const nonTitleFormatMinor = tableSrc
      .split("\n")
      .filter((line) => line.includes("formatMinor(") && !line.includes("title={formatMinor("));
    assert.deepEqual(nonTitleFormatMinor, []);
  });

  it("groups by date when sorted by occurredAt and renders row time", () => {
    assert.match(tableSrc, /groupTransactionsByDate/);
    assert.match(tableSrc, /sort\s*!==\s*"occurredAt"|sort\s*===\s*"occurredAt"/);
    assert.match(tableSrc, /formatStreamTime\(tx\.occurredAt\)/);
  });
});

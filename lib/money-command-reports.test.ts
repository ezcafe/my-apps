import assert from "node:assert/strict";
import { mock, test } from "node:test";
import * as options from "@/lib/money-query-options";

test("combined reports preserve partial data and forward cancellation", async () => {
  const controller = new AbortController();
  const transport = mock.method(globalThis, "fetch", async (_input, init) => {
    assert.equal(init?.signal, controller.signal);
    const operation = JSON.parse(String(init?.body));
    assert.match(operation.query, /query MoneyCommandReports/);
    return Response.json({
      data: { moneyCommandReports: { summary: { marker: 42 }, distribution: null } },
      errors: [{ message: "Section unavailable", path: ["moneyCommandReports", "distribution"] }],
    });
  });
  try {
    const query = options.moneyCommandReportsQueryOptions("workspace-1", "");
    assert.equal(typeof query.queryFn, "function");
    if (typeof query.queryFn !== "function") throw new Error("Missing query function");
    const result = await query.queryFn({
      signal: controller.signal,
      queryKey: query.queryKey,
    } as Parameters<typeof query.queryFn>[0]);
    assert.deepEqual(result.reports.summary, { marker: 42 });
    assert.equal(result.sectionErrors.has("distribution"), true);
    assert.equal(result.sectionErrors.has("summary"), false);
    assert.equal(transport.mock.callCount(), 1);
  } finally {
    transport.mock.restore();
  }
});

test("cancelling a report does not count as a circuit failure", async () => {
  const { requestCircuitSnapshot } = await import("@/lib/request-circuit");
  const controller = new AbortController();
  const transport = mock.method(globalThis, "fetch", async () => {
    controller.abort();
    throw new Error("DB_UNAVAILABLE");
  });
  try {
    const query = options.moneyCommandReportsQueryOptions("workspace-1", "");
    if (typeof query.queryFn !== "function") throw new Error("Missing query function");
    const read = query.queryFn({
      signal: controller.signal,
      queryKey: query.queryKey,
    } as Parameters<typeof query.queryFn>[0]);
    await assert.rejects(Promise.resolve(read), /DB_UNAVAILABLE/);
    assert.equal(requestCircuitSnapshot().consecutiveFailures, 0);
    assert.equal(transport.mock.callCount(), 1);
  } finally {
    transport.mock.restore();
  }
});

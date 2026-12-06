import assert from "node:assert/strict";
import { test } from "node:test";
import * as guards from "@/lib/request-guards";

test("multipart parsing stops at the byte cap without a Content-Length", async () => {
  let reads = 0;
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      reads += 1;
      controller.enqueue(new Uint8Array(32));
      if (reads >= 100) controller.close();
    },
    cancel() { cancelled = true; },
  });
  const request = new Request("http://localhost/import", {
    method: "POST",
    body,
    headers: { "content-type": "multipart/form-data; boundary=upload" },
    duplex: "half",
  } as RequestInit);
  await assert.rejects(() => guards.readFormDataBounded(request, 64), /Payload too large/);
  assert.equal(cancelled, true);
  assert.ok(reads < 100);
});

test("multipart parsing preserves binary files and metadata within the cap", async () => {
  const body = new FormData();
  body.set("file", new File([new Uint8Array([0, 255, 153])], "sample.zip"));
  body.set("type", "accounts");
  const request = new Request("http://localhost/import", { method: "POST", body });
  const form = await guards.readFormDataBounded(request, 1024);
  const file = form.get("file");
  assert.ok(file instanceof File);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), new Uint8Array([0, 255, 153]));
  assert.equal(form.get("type"), "accounts");
});

test("multipart parsing rejects an advertised oversize and a malformed boundary", async () => {
  const oversized = new Request("http://localhost/import", {
    method: "POST",
    body: "unused",
    headers: { "content-length": "1025", "content-type": "multipart/form-data; boundary=upload" },
  });
  await assert.rejects(() => guards.readFormDataBounded(oversized, 1024), /Payload too large/);
  assert.equal(oversized.bodyUsed, false);

  const malformed = new Request("http://localhost/import", {
    method: "POST",
    body: "invalid multipart",
    headers: { "content-type": "multipart/form-data; boundary=upload" },
  });
  await assert.rejects(() => guards.readFormDataBounded(malformed, 1024), TypeError);
});

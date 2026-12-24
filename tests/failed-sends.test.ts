import assert from "node:assert/strict";
import test from "node:test";

import type { Send } from "../lib/api-types";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { failedSends } from "../lib/failed-sends.ts";

const NOW = Date.parse("2026-12-20T12:00:00");
const send = (id: number, over: Partial<Send>) =>
  ({ id, kind: "event-certificate", status: "partial", failed: 2, succeeded: 5, total: 7, created_at: "2026-12-19T12:00:00", event: { id: 9, name: "x" }, ...over }) as Send;
const ids = (sends: Send[]) => failedSends(sends, NOW).map((s) => s.id);

test("only sends from the last week that missed someone", () => {
  assert.deepEqual(ids([send(3, { failed: 0, status: "succeeded", kind: "campaign" }), send(2, {}), send(1, { created_at: "2026-12-01T12:00:00" })]), [2]);
  assert.deepEqual(ids([send(4, { kind: "campaign", status: "failed", failed: 0 })]), [4]);
});

test("a clean later run of the same event's certificates clears the earlier miss", () => {
  const retry = send(3, { failed: 0, status: "succeeded" });
  assert.deepEqual(ids([retry, send(2, {})]), []);
  assert.deepEqual(ids([retry, send(2, { event: { id: 8, name: "y" } })]), [2]);
  assert.deepEqual(ids([retry, send(2, { kind: "event-message" })]), [2]);
});

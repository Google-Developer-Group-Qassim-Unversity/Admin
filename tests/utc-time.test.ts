import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { parseUtcDateTime } from "../lib/utils.ts";

test("a server time without a zone is UTC, not the reader's own time", () => {
  assert.equal(parseUtcDateTime("2026-12-27T08:47:10").toISOString(), "2026-12-27T08:47:10.000Z");
  assert.equal(parseUtcDateTime("2026-12-27T08:47:10.123456").toISOString(), "2026-12-27T08:47:10.123Z");
});

test("a time that names its zone keeps it", () => {
  assert.equal(parseUtcDateTime("2026-12-27T08:47:10Z").toISOString(), "2026-12-27T08:47:10.000Z");
  assert.equal(parseUtcDateTime("2026-12-27T11:47:10+03:00").toISOString(), "2026-12-27T08:47:10.000Z");
});

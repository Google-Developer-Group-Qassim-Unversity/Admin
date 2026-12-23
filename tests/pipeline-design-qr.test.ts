import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { buildEventQrFilename, getRequestEventUrl } from "../lib/pipeline-design-qr.ts";

test("getRequestEventUrl prefers event_url, falls back to event.public_url, and rejects non-HTTP values", () => {
  assert.equal(
    getRequestEventUrl({ event_url: "https://gdg-q.com/events/209", event: null }),
    "https://gdg-q.com/events/209",
  );
  assert.equal(
    getRequestEventUrl({
      event_url: null,
      event: { public_url: "https://gdg-q.com/events/210" } as never,
    }),
    "https://gdg-q.com/events/210",
  );
  assert.equal(getRequestEventUrl({ event_url: null, event: null }), null);
  assert.equal(getRequestEventUrl({ event_url: "javascript:alert(1)", event: null }), null);
});

test("buildEventQrFilename uses event_id when available and falls back to request id", () => {
  assert.equal(buildEventQrFilename({ id: "req-1", event_id: 209 }, "png"), "event-209-qr.png");
  assert.equal(buildEventQrFilename({ id: "req-1", event_id: null }, "svg"), "event-req-1-qr.svg");
});

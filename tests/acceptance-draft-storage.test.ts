import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { acceptanceDraftKey, buildAcceptanceMeetingRow, clearAcceptanceDraft, defaultAcceptanceSubject, eventSnapshotsEqual, loadAcceptanceDraft, resolveAcceptanceDraft, saveAcceptanceDraft } from "../lib/acceptance-draft-storage.ts";
import type { AcceptanceEventSnapshot, StorageLike } from "../lib/acceptance-draft-storage";

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const BASE_EVENT: AcceptanceEventSnapshot = {
  name: "ورشة Flutter",
  start_datetime: "2026-12-25 18:00:00",
  end_datetime: "2026-12-25 20:00:00",
  location: "ROOM-A",
};

test("saves and loads an acceptance draft scoped by event id", () => {
  const storage = makeMemoryStorage();
  saveAcceptanceDraft(
    42,
    {
      subject: "قبول ورشة Flutter - الدفعة الثانية",
      whatsappUrl: "https://chat.whatsapp.com/abc",
      bodyHtml: "<p>مرحباً</p>",
      eventSnapshot: BASE_EVENT,
    },
    storage,
  );
  saveAcceptanceDraft(
    99,
    { whatsappUrl: "https://chat.whatsapp.com/xyz" },
    storage,
  );

  assert.deepEqual(loadAcceptanceDraft(42, storage), {
    subject: "قبول ورشة Flutter - الدفعة الثانية",
    whatsappUrl: "https://chat.whatsapp.com/abc",
    bodyHtml: "<p>مرحباً</p>",
    eventSnapshot: BASE_EVENT,
  });
  assert.deepEqual(loadAcceptanceDraft(99, storage), {
    whatsappUrl: "https://chat.whatsapp.com/xyz",
  });
  assert.equal(loadAcceptanceDraft(100, storage), null);
});

test("clearing one event draft leaves other events untouched", () => {
  const storage = makeMemoryStorage();
  saveAcceptanceDraft(1, { subject: "A", whatsappUrl: "" }, storage);
  saveAcceptanceDraft(2, { subject: "B", whatsappUrl: "" }, storage);

  clearAcceptanceDraft(1, storage);

  assert.equal(loadAcceptanceDraft(1, storage), null);
  assert.deepEqual(loadAcceptanceDraft(2, storage), { subject: "B", whatsappUrl: "" });
});

test("ignores corrupt or invalid stored payloads and undefined event ids", () => {
  const storage = makeMemoryStorage();
  storage.setItem(acceptanceDraftKey(5), "{not valid json");
  storage.setItem(acceptanceDraftKey(6), JSON.stringify({ subject: 123, whatsappUrl: "" }));
  storage.setItem(acceptanceDraftKey(7), JSON.stringify({ subject: "ok", whatsappUrl: "", bodyHtml: 99 }));
  storage.setItem(acceptanceDraftKey(8), JSON.stringify({ whatsappUrl: "", eventSnapshot: { name: "x" } }));

  assert.equal(loadAcceptanceDraft(5, storage), null);
  assert.equal(loadAcceptanceDraft(6, storage), null);
  assert.equal(loadAcceptanceDraft(7, storage), null);
  assert.equal(loadAcceptanceDraft(8, storage), null);
  assert.equal(loadAcceptanceDraft(undefined, storage), null);
});

test("swallows storage exceptions cleanly", () => {
  const throwing: StorageLike = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };

  assert.doesNotThrow(() => saveAcceptanceDraft(10, { subject: "x", whatsappUrl: "" }, throwing));
  assert.equal(loadAcceptanceDraft(10, throwing), null);
  assert.doesNotThrow(() => clearAcceptanceDraft(10, throwing));
});

test("resolveAcceptanceDraft restores body when event details still match", () => {
  const resolved = resolveAcceptanceDraft(
    {
      whatsappUrl: "https://chat.whatsapp.com/abc",
      bodyHtml: "<p>ROOM-A custom</p>",
      eventSnapshot: { ...BASE_EVENT },
    },
    BASE_EVENT,
  );

  assert.deepEqual(resolved, {
    subject: defaultAcceptanceSubject(BASE_EVENT.name),
    customSubject: false,
    whatsappUrl: "https://chat.whatsapp.com/abc",
    bodyHtml: "<p>ROOM-A custom</p>",
    bodyRefreshed: false,
    hasDraft: true,
  });
});

test("resolveAcceptanceDraft drops stale body when event location, time, or name changes, keeping WhatsApp link and custom subject", () => {
  const saved = {
    subject: "رسالة مخصصة",
    whatsappUrl: "https://chat.whatsapp.com/abc",
    bodyHtml: "<p>ROOM-A custom</p>",
    eventSnapshot: BASE_EVENT,
  };

  for (const changed of [
    { ...BASE_EVENT, location: "ROOM-B" },
    { ...BASE_EVENT, start_datetime: "2026-12-26 18:00:00" },
    { ...BASE_EVENT, end_datetime: "2026-12-25 21:00:00" },
    { ...BASE_EVENT, name: "ورشة Dart" },
    { ...BASE_EVENT, meeting_url: "https://meet.google.com/abc-defg-hij" },
  ]) {
    const resolved = resolveAcceptanceDraft(saved, changed);
    assert.equal(resolved.bodyHtml, undefined);
    assert.equal(resolved.bodyRefreshed, true);
    assert.equal(resolved.whatsappUrl, "https://chat.whatsapp.com/abc");
    assert.equal(resolved.subject, "رسالة مخصصة");
    assert.equal(resolved.customSubject, true);
    assert.equal(resolved.hasDraft, true);
  }
});

test("resolveAcceptanceDraft drops body from legacy drafts missing eventSnapshot", () => {
  const resolved = resolveAcceptanceDraft(
    { whatsappUrl: "", bodyHtml: "<p>old</p>" },
    BASE_EVENT,
  );

  assert.equal(resolved.bodyHtml, undefined);
  assert.equal(resolved.bodyRefreshed, true);
  assert.equal(resolved.hasDraft, false);
});

test("resolveAcceptanceDraft uses renamed event's default subject when only WhatsApp link was saved", () => {
  const resolved = resolveAcceptanceDraft(
    { whatsappUrl: "https://chat.whatsapp.com/abc" },
    { ...BASE_EVENT, name: "ورشة Next.js" },
  );

  assert.equal(resolved.subject, "قبول ورشة Next.js");
  assert.equal(resolved.customSubject, false);
  assert.equal(resolved.whatsappUrl, "https://chat.whatsapp.com/abc");
  assert.equal(resolved.hasDraft, true);
});

test("eventSnapshotsEqual compares all four template fields", () => {
  assert.equal(eventSnapshotsEqual(BASE_EVENT, { ...BASE_EVENT }), true);
  assert.equal(eventSnapshotsEqual(BASE_EVENT, { ...BASE_EVENT, location: "ROOM-B" }), false);
  assert.equal(eventSnapshotsEqual(BASE_EVENT, undefined), false);
});

test("live event change while open with edited body drops stale body and persists clean draft", () => {
  const storage = makeMemoryStorage();
  const inMemoryBeforeChange = {
    whatsappUrl: "https://chat.whatsapp.com/abc",
    bodyHtml: "<p>edited ROOM-A</p>",
    eventSnapshot: BASE_EVENT,
  };
  saveAcceptanceDraft(42, inMemoryBeforeChange, storage);

  const updatedEvent: AcceptanceEventSnapshot = { ...BASE_EVENT, location: "ROOM-B" };
  const resolved = resolveAcceptanceDraft(inMemoryBeforeChange, updatedEvent);

  assert.equal(resolved.bodyHtml, undefined);
  assert.equal(resolved.bodyRefreshed, true);
  assert.equal(resolved.whatsappUrl, "https://chat.whatsapp.com/abc");
  assert.equal(resolved.hasDraft, true);

  saveAcceptanceDraft(42, { whatsappUrl: resolved.whatsappUrl }, storage);
  const afterReopen = resolveAcceptanceDraft(loadAcceptanceDraft(42, storage), updatedEvent);
  assert.equal(afterReopen.bodyHtml, undefined);
  assert.equal(afterReopen.bodyRefreshed, false);
  assert.equal(afterReopen.whatsappUrl, "https://chat.whatsapp.com/abc");
});

test("buildAcceptanceMeetingRow renders a safe link for valid HTTP(S) meeting URLs and omits blank or unsafe values", () => {
  assert.equal(buildAcceptanceMeetingRow(null), "");
  assert.equal(buildAcceptanceMeetingRow("   "), "");
  assert.equal(buildAcceptanceMeetingRow("javascript:alert(1)"), "");

  const row = buildAcceptanceMeetingRow("  https://meet.google.com/abc-defg-hij?authuser=0&hs=1  ");
  assert.match(row, /رابط اللقاء/);
  assert.match(row, /href="https:\/\/meet\.google\.com\/abc-defg-hij\?authuser=0&amp;hs=1"/);
  assert.match(row, /dir="ltr"/);
});

test("a body edited on an older template is replaced, keeping the subject and WhatsApp link", () => {
  const storage = makeMemoryStorage();
  storage.setItem(
    acceptanceDraftKey(7),
    JSON.stringify({ subject: "مخصص", whatsappUrl: "https://chat.whatsapp.com/abc", bodyHtml: "<p>old</p>", eventSnapshot: BASE_EVENT }),
  );
  const resolved = resolveAcceptanceDraft(loadAcceptanceDraft(7, storage), BASE_EVENT);
  assert.equal(resolved.bodyHtml, undefined);
  assert.equal(resolved.bodyRefreshed, true);
  assert.equal(resolved.subject, "مخصص");
  assert.equal(resolved.whatsappUrl, "https://chat.whatsapp.com/abc");
});

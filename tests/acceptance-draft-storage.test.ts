import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { acceptanceDraftKey, clearAcceptanceDraft, loadAcceptanceDraft, saveAcceptanceDraft } from "../lib/acceptance-draft-storage.ts";
import type { StorageLike } from "../lib/acceptance-draft-storage";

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

test("saves and loads an acceptance draft scoped by event id", () => {
  const storage = makeMemoryStorage();
  saveAcceptanceDraft(
    42,
    { subject: "قبول ورشة Flutter", whatsappUrl: "https://chat.whatsapp.com/abc", bodyHtml: "<p>مرحباً</p>" },
    storage,
  );
  saveAcceptanceDraft(
    99,
    { subject: "قبول هاكاثون", whatsappUrl: "https://chat.whatsapp.com/xyz" },
    storage,
  );

  assert.deepEqual(loadAcceptanceDraft(42, storage), {
    subject: "قبول ورشة Flutter",
    whatsappUrl: "https://chat.whatsapp.com/abc",
    bodyHtml: "<p>مرحباً</p>",
  });
  assert.deepEqual(loadAcceptanceDraft(99, storage), {
    subject: "قبول هاكاثون",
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

  assert.equal(loadAcceptanceDraft(5, storage), null);
  assert.equal(loadAcceptanceDraft(6, storage), null);
  assert.equal(loadAcceptanceDraft(7, storage), null);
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

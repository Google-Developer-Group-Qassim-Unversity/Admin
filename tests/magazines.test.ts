import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { resolveCoverPreviewUrl, toCreateMagazinePayload, validateMagazineForm } from "../lib/magazines.ts";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { canOpen, DEPARTMENT_SCOPED } from "../lib/access.ts";

const VALID_FORM = {
  title: "مجلة قوقل لشهر أكتوبر 2026",
  slug: "gdg-volume-7",
  description: "إصدار جديد",
  pdf_url: "https://heyzine.com/flip-book/example.html",
  cover_image: "/magazine/picV7.jpg",
  publish_date: "2026-10-20",
  pages: "14",
  is_hidden: false,
};

test("validateMagazineForm accepts valid input with optional slug and relative cover image", () => {
  assert.deepEqual(validateMagazineForm(VALID_FORM), []);
  assert.deepEqual(validateMagazineForm({ ...VALID_FORM, slug: "" }), []);
  assert.deepEqual(
    validateMagazineForm({ ...VALID_FORM, cover_image: "https://cdn.example.com/cover.png" }),
    [],
  );
});

test("validateMagazineForm rejects invalid URLs, slugs, dates, and page counts", () => {
  assert.deepEqual(
    validateMagazineForm({
      title: "   ",
      slug: "Bad Slug!",
      description: "",
      pdf_url: "ftp://example.com/file.pdf",
      cover_image: "relative/no-slash.jpg",
      publish_date: "20-10-2026",
      pages: "0",
      is_hidden: false,
    }),
    ["title", "slug", "pdf_url", "cover_image", "publish_date", "pages"],
  );
});

test("toCreateMagazinePayload omits blank slug and trims strings", () => {
  const payload = toCreateMagazinePayload({ ...VALID_FORM, slug: "  ", title: "  Issue 7  " });
  assert.equal("slug" in payload, false);
  assert.equal(payload.title, "Issue 7");
  assert.equal(payload.pages, 14);
});

test("resolveCoverPreviewUrl resolves relative paths against the public site URL", () => {
  assert.equal(
    resolveCoverPreviewUrl("/magazine/picV6.jpg", "https://gdg-q.com/"),
    "https://gdg-q.com/magazine/picV6.jpg",
  );
  assert.equal(
    resolveCoverPreviewUrl("https://cdn.example.com/v7.png", "https://gdg-q.com"),
    "https://cdn.example.com/v7.png",
  );
});

test("magazines.manage is club-scoped and gates /magazines", () => {
  assert.equal(DEPARTMENT_SCOPED.has("magazines.manage"), false);
  const baseAccess = {
    member_id: 2,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [],
  };
  assert.equal(
    canOpen({ ...baseAccess, permissions: ["admin.access", "events.view"] }, "/magazines"),
    false,
  );
  assert.equal(
    canOpen({ ...baseAccess, permissions: ["admin.access", "magazines.manage"] }, "/magazines"),
    true,
  );
});

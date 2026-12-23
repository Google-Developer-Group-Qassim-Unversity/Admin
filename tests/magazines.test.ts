import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MAX_MAGAZINE_PAGES,
  MAX_MAGAZINE_TITLE,
  resolveCoverPreviewUrl,
  toCreateMagazinePayload,
  toUpdateMagazinePayload,
  validateMagazineForm,
// @ts-expect-error Node's strip-types runner requires the source extension.
} from "../lib/magazines.ts";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { canOpen, DEPARTMENT_SCOPED } from "../lib/access.ts";

const VALID_FORM = {
  title: "مجلة قوقل لشهر أكتوبر 2026",
  slug: "gdg-volume-7",
  description: "إصدار جديد",
  pdf_url: "https://heyzine.com/flip-book/example.html",
  download_url: "https://cdnm.heyzine.com/files/uploaded/example.pdf",
  cover_image: "/magazine/picV7.jpg",
  publish_date: "2026-10-20",
  pages: "14",
  is_hidden: false,
};

test("validateMagazineForm accepts valid input with optional slug, download_url, and relative cover", () => {
  assert.deepEqual(validateMagazineForm(VALID_FORM), []);
  assert.deepEqual(validateMagazineForm({ ...VALID_FORM, slug: "", download_url: "" }), []);
  assert.deepEqual(
    validateMagazineForm({ ...VALID_FORM, cover_image: "https://cdn.example.com/cover.png" }),
    [],
  );
});

test("validateMagazineForm rejects invalid URLs, slugs, dates, page counts, and upper limits", () => {
  assert.deepEqual(
    validateMagazineForm({
      title: "   ",
      slug: "Bad Slug!",
      description: "",
      pdf_url: "ftp://example.com/file.pdf",
      download_url: "/not-absolute.pdf",
      cover_image: "relative/no-slash.jpg",
      publish_date: "20-10-2026",
      pages: "0",
      is_hidden: false,
    }),
    ["title", "slug", "pdf_url", "download_url", "cover_image", "publish_date", "pages"],
  );

  assert.deepEqual(
    validateMagazineForm({
      ...VALID_FORM,
      title: "x".repeat(MAX_MAGAZINE_TITLE + 1),
      pages: String(MAX_MAGAZINE_PAGES + 1),
    }),
    ["title", "pages"],
  );
});

test("toCreateMagazinePayload and toUpdateMagazinePayload handle blank slug and download_url", () => {
  const created = toCreateMagazinePayload({
    ...VALID_FORM,
    slug: "  ",
    download_url: "   ",
    title: "  Issue 7  ",
  });
  assert.equal("slug" in created, false);
  assert.equal("download_url" in created, false);
  assert.equal(created.title, "Issue 7");

  const updated = toUpdateMagazinePayload({ ...VALID_FORM, download_url: "  " });
  assert.equal(updated.download_url, "");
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

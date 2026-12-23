import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkMagazineFile,
  emptyMagazineForm,
  magazineCoverUrl,
  magazineToForm,
  MAX_MAGAZINE_FILE_BYTES,
  MAX_MAGAZINE_TITLE,
  toCreateMagazinePayload,
  toUpdateMagazinePayload,
  uploadErrorFrom,
  validateMagazineForm,
// @ts-expect-error Node's strip-types runner requires the source extension.
} from "../lib/magazines.ts";
import type { Magazine } from "../lib/api-types";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { canOpen, DEPARTMENT_SCOPED } from "../lib/access.ts";

const LINKED: Magazine = {
  id: "m6",
  slug: "gdg-volume-6",
  title: "مجلة قوقل لشهر سبتمبر 2026",
  description: "",
  pdf_url: "https://heyzine.com/flip-book/example.html",
  download_url: null,
  cover_image: "/magazine/picV6.jpg",
  publish_date: "2026-10-10",
  pages: 16,
  is_hidden: false,
  created_at: "2026-10-10T10:00:00",
  updated_at: "2026-10-10T10:00:00",
};

const UPLOADED: Magazine = {
  ...LINKED,
  id: "m7",
  cover_image: "https://cdn.example.com/f7/page-002.webp",
  cover_page: 2,
  file: {
    id: "f7",
    file_name: "december.pdf",
    status: "ready",
    page_count: 2,
    pages_ready: 2,
    page_width: 1600,
    page_height: 2264,
    direction: "ltr",
    pdf_url: "https://cdn.example.com/f7/magazine.pdf",
    page_images: ["https://cdn.example.com/f7/page-001.webp", "https://cdn.example.com/f7/page-002.webp"],
    thumbnails: ["https://cdn.example.com/f7/thumb-001.webp", "https://cdn.example.com/f7/thumb-002.webp"],
  },
};

test("only a title and a date are needed", () => {
  const blank = emptyMagazineForm("2026-12-23");
  assert.deepEqual(validateMagazineForm(blank), ["title"]);
  assert.deepEqual(validateMagazineForm({ ...blank, title: "عدد ديسمبر" }), []);
  assert.deepEqual(
    validateMagazineForm({ ...blank, title: "x".repeat(MAX_MAGAZINE_TITLE + 1), publish_date: "" }),
    ["title", "publish_date"],
  );
});

test("a new issue is its details and the uploaded file, with the first page as cover", () => {
  assert.deepEqual(toCreateMagazinePayload({ ...emptyMagazineForm("2026-12-23"), title: "  عدد ديسمبر " }, "f7"), {
    title: "عدد ديسمبر",
    description: "",
    publish_date: "2026-12-23",
    is_hidden: false,
    cover_page: 1,
    file_id: "f7",
  });
});

test("editing a linked issue leaves its link, cover and page count alone", () => {
  assert.deepEqual(toUpdateMagazinePayload(magazineToForm(LINKED)), {
    title: LINKED.title,
    description: "",
    publish_date: "2026-10-10",
    is_hidden: false,
  });
});

test("editing an uploaded issue sends the direction only when someone chose one", () => {
  const form = magazineToForm(UPLOADED);
  assert.equal(toUpdateMagazinePayload(form).cover_page, 2);
  assert.equal("direction" in toUpdateMagazinePayload(form), false);
  assert.equal(toUpdateMagazinePayload({ ...form, direction: "rtl" }).direction, "rtl");
  assert.equal(toUpdateMagazinePayload(form, "f8").file_id, "f8");
});

test("a file is refused before it is sent when it cannot work", () => {
  const pdf = { name: "عدد.PDF", size: 1000, type: "" };
  assert.equal(checkMagazineFile(pdf), null);
  assert.equal(checkMagazineFile({ ...pdf, name: "cover.png", type: "image/png" }), "not_a_pdf");
  assert.equal(checkMagazineFile({ ...pdf, size: MAX_MAGAZINE_FILE_BYTES + 1 }), "file_too_large");
  assert.equal(uploadErrorFrom("pdf_locked"), "pdf_locked");
  assert.equal(uploadErrorFrom("something_new"), "upload_failed");
  assert.equal(uploadErrorFrom(undefined), "upload_failed");
});

test("the list shows the cover page's thumbnail, or a linked issue's own cover", () => {
  assert.equal(magazineCoverUrl(UPLOADED, "https://gdg-q.com"), "https://cdn.example.com/f7/thumb-002.webp");
  assert.equal(magazineCoverUrl(LINKED, "https://gdg-q.com/"), "https://gdg-q.com/magazine/picV6.jpg");
  const elsewhere = { ...LINKED, cover_image: "https://cdn.example.com/v7.png" };
  assert.equal(magazineCoverUrl(elsewhere, "https://gdg-q.com"), "https://cdn.example.com/v7.png");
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

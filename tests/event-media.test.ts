import test from "node:test";
import assert from "node:assert/strict";

// @ts-expect-error Node's strip-types runner requires the source extension.
import { can, DEPARTMENT_SCOPED, PERM_GROUPS, type AccessMe } from "../lib/access.ts";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { PHOTO_MAX_BYTES, REPORT_MAX_BYTES, buildEventMediaUploadQuery, canManageContentKind, canUploadEventMedia, isMediaKind, validateEventMediaFile } from "../lib/event-media.ts";

const mediaOfficer: AccessMe = {
  member_id: 20,
  is_staff: true,
  is_super_admin: false,
  semester: null,
  departments: [
    {
      id: 23,
      name: "Media",
      ar_name: "الإعلام",
      roles: ["leader"],
      permissions: ["events.edit"],
    },
  ],
  permissions: ["admin.access", "events.view", "events.edit", "events.media_upload"],
};

const techLeader: AccessMe = {
  member_id: 30,
  is_staff: true,
  is_super_admin: false,
  semester: null,
  departments: [
    {
      id: 11,
      name: "Mobile Development",
      ar_name: "تطوير التطبيقات",
      roles: ["leader"],
      permissions: ["events.edit"],
    },
  ],
  permissions: ["admin.access", "events.view", "events.edit"],
};

test("events.media_upload is club-scoped and grouped under events", () => {
  assert.equal(DEPARTMENT_SCOPED.has("events.media_upload"), false);
  assert.ok(PERM_GROUPS.events.includes("events.media_upload"));
});

test("validateEventMediaFile enforces Backend extensions and byte limits for reports and photos", () => {
  assert.deepEqual(validateEventMediaFile({ name: "Summary.PDF", size: 1024 }, "report"), { valid: true });
  assert.deepEqual(validateEventMediaFile({ name: "metrics.xlsx", size: REPORT_MAX_BYTES }, "report"), {
    valid: true,
  });
  assert.deepEqual(validateEventMediaFile({ name: "too-big.pdf", size: REPORT_MAX_BYTES + 1 }, "report"), {
    valid: false,
    reason: "too_large",
  });
  assert.deepEqual(validateEventMediaFile({ name: "photo.png", size: 1024 }, "report"), {
    valid: false,
    reason: "unsupported",
  });

  assert.deepEqual(validateEventMediaFile({ name: "stage.JPG", size: PHOTO_MAX_BYTES }, "photo"), { valid: true });
  assert.deepEqual(validateEventMediaFile({ name: "cover.webp", size: 2048 }, "photo"), { valid: true });
  assert.deepEqual(validateEventMediaFile({ name: "huge.png", size: PHOTO_MAX_BYTES + 1 }, "photo"), {
    valid: false,
    reason: "too_large",
  });
  assert.deepEqual(validateEventMediaFile({ name: "report.pdf", size: 1024 }, "photo"), {
    valid: false,
    reason: "unsupported",
  });
});

test("buildEventMediaUploadQuery encodes event_id, kind, optional label, and published flag", () => {
  assert.equal(
    buildEventMediaUploadQuery({ eventId: 209, kind: "report", label: "  تقرير الفعالية  ", published: true }),
    "event_id=209&kind=report&label=%D8%AA%D9%82%D8%B1%D9%8A%D8%B1+%D8%A7%D9%84%D9%81%D8%B9%D8%A7%D9%84%D9%8A%D8%A9&published=true",
  );
  assert.equal(
    buildEventMediaUploadQuery({ eventId: 42, kind: "photo", label: "   ", published: false }),
    "event_id=42&kind=photo&published=false",
  );
});

test("canUploadEventMedia and canManageContentKind separate club-scoped media access from department event edits", () => {
  assert.equal(isMediaKind("report"), true);
  assert.equal(isMediaKind("photo"), true);
  assert.equal(isMediaKind("slides"), false);

  const mediaCan = (perm: "events.edit" | "events.media_upload", deptId?: number | null) =>
    can(mediaOfficer, perm, deptId);
  const techCan = (perm: "events.edit" | "events.media_upload", deptId?: number | null) =>
    can(techLeader, perm, deptId);

  // Media officer working on Mobile Development's event (dept 11):
  // can manage reports & photos, cannot edit slides or recordings.
  assert.equal(canUploadEventMedia(mediaCan, 11), true);
  assert.equal(canManageContentKind(mediaCan, 11, "report"), true);
  assert.equal(canManageContentKind(mediaCan, 11, "photo"), true);
  assert.equal(canManageContentKind(mediaCan, 11, "slides"), false);
  assert.equal(canManageContentKind(mediaCan, 11, "recording"), false);

  // Mobile Development leader on own event (dept 11) vs another department (dept 21):
  assert.equal(canUploadEventMedia(techCan, 11), true);
  assert.equal(canManageContentKind(techCan, 11, "report"), true);
  assert.equal(canManageContentKind(techCan, 11, "slides"), true);
  assert.equal(canUploadEventMedia(techCan, 21), false);
  assert.equal(canManageContentKind(techCan, 21, "photo"), false);
});

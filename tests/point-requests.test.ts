import test from "node:test";
import assert from "node:assert/strict";

// @ts-expect-error Node's strip-types runner requires the source extension.
import { canOpen, DEPARTMENT_SCOPED, PERM_GROUPS, type AccessMe } from "../lib/access.ts";
import {
  MAX_POINT_REQUEST_TITLE,
  buildCreatePointRequestPayload,
  canWithdrawPointRequest,
  countPointRequestsByStatus,
  filterPointRequests,
  firstAccessiblePointsRoute,
  normalizeReviewNote,
  validatePointRequestForm,
  type PointRequestFormValues,
// @ts-expect-error Node's strip-types runner requires the source extension.
} from "../lib/point-requests.ts";

const baseForm = (): PointRequestFormValues => ({
  title: "Hackathon mentor bonus",
  reason: "Mentored 3 teams through finals",
  recipient_type: "member",
  points: "15",
  source_action_id: null,
  member_ids: [101],
  department_ids: [],
  is_public: true,
});

test("points.request and points.request_review are club-scoped and open /points/requests", () => {
  assert.equal(DEPARTMENT_SCOPED.has("points.request"), false);
  assert.equal(DEPARTMENT_SCOPED.has("points.request_review"), false);
  assert.equal(PERM_GROUPS.points.includes("points.request"), true);
  assert.equal(PERM_GROUPS.points.includes("points.request_review"), true);

  const requester: AccessMe = {
    member_id: 7,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [],
    permissions: ["admin.access", "points.request"],
  };

  assert.equal(canOpen(requester, "/points"), true);
  assert.equal(canOpen(requester, "/points/requests"), true);
  assert.equal(canOpen(requester, "/points/manage"), false);
});

test("validatePointRequestForm enforces title, non-zero integer points in range, and matching recipients", () => {
  assert.deepEqual(validatePointRequestForm(baseForm()), []);

  assert.deepEqual(
    validatePointRequestForm({
      ...baseForm(),
      title: "   ",
      points: "0",
      member_ids: [],
    }),
    ["title", "points", "recipients"],
  );

  assert.deepEqual(
    validatePointRequestForm({
      ...baseForm(),
      points: "10001",
    }),
    ["points"],
  );

  assert.deepEqual(
    validatePointRequestForm({
      ...baseForm(),
      title: "a".repeat(150),
    }),
    [],
  );

  assert.equal(MAX_POINT_REQUEST_TITLE, 150);
  assert.deepEqual(
    validatePointRequestForm({
      ...baseForm(),
      title: "a".repeat(151),
    }),
    ["title"],
  );

  assert.deepEqual(
    validatePointRequestForm({
      ...baseForm(),
      points: "-50",
      recipient_type: "department",
      department_ids: [11],
      member_ids: [],
    }),
    [],
  );
});

test("firstAccessiblePointsRoute routes non-points.custom staff to their first permitted tab", () => {
  const makeAccess = (permissions: AccessMe["permissions"]): AccessMe => ({
    member_id: 7,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [],
    permissions,
  });

  assert.equal(firstAccessiblePointsRoute(makeAccess(["admin.access", "points.custom"])), "/points/log");
  assert.equal(
    firstAccessiblePointsRoute({
      ...makeAccess(["admin.access"]),
      departments: [{ id: 11, name: "Mobile", ar_name: "تطوير التطبيقات", roles: ["leader"], permissions: [] }],
    }),
    "/points",
  );
  assert.equal(firstAccessiblePointsRoute(makeAccess(["admin.access", "points.request"])), "/points/requests");
  assert.equal(firstAccessiblePointsRoute(makeAccess(["admin.access", "points.request_review"])), "/points/requests");
  assert.equal(firstAccessiblePointsRoute(makeAccess(["admin.access", "points.catalogue"])), "/points/manage");
  assert.equal(firstAccessiblePointsRoute(makeAccess(["admin.access", "kpi.targets"])), "/points/targets");
  assert.equal(firstAccessiblePointsRoute(makeAccess(["admin.access"])), "/points/monthly");
});

test("buildCreatePointRequestPayload computes points_override and scopes recipient IDs", () => {
  const payload = buildCreatePointRequestPayload(
    {
      ...baseForm(),
      points: "20",
      recipient_type: "member",
      member_ids: [10, 20],
      department_ids: [99],
    },
    { id: 5, points: 10, action_name: "Mentoring", ar_action_name: "إرشاد" },
  );

  assert.equal(payload.points, 20);
  assert.equal(payload.source_action_id, 5);
  assert.equal(payload.points_override, true);
  assert.deepEqual(payload.member_ids, [10, 20]);
  assert.deepEqual(payload.department_ids, []);
  assert.equal(payload.label_en, "Mentoring");
  assert.equal(payload.label_ar, "إرشاد");
});

test("canWithdrawPointRequest allows only pending requests by their owner or a reviewer", () => {
  const owner: AccessMe = {
    member_id: 7,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [],
    permissions: ["admin.access", "points.request"],
  };
  const other: AccessMe = { ...owner, member_id: 8 };
  const reviewer: AccessMe = { ...other, permissions: ["admin.access", "points.request_review"] };

  assert.equal(canWithdrawPointRequest({ status: "pending", requested_by_id: 7 }, owner), true);
  assert.equal(canWithdrawPointRequest({ status: "approved", requested_by_id: 7 }, owner), false);
  assert.equal(canWithdrawPointRequest({ status: "pending", requested_by_id: 7 }, other), false);
  assert.equal(canWithdrawPointRequest({ status: "pending", requested_by_id: 7 }, reviewer), true);
});

test("countPointRequestsByStatus, filterPointRequests, and normalizeReviewNote work cleanly", () => {
  const items = [
    { id: "1", status: "pending" },
    { id: "2", status: "approved" },
    { id: "3", status: "pending" },
    { id: "4", status: "rejected" },
  ] as never[];

  assert.deepEqual(countPointRequestsByStatus(items), { pending: 2, approved: 1, rejected: 1 });
  assert.equal(filterPointRequests(items, "pending").length, 2);
  assert.equal(filterPointRequests(items, "all").length, 4);
  assert.equal(normalizeReviewNote("   "), null);
  assert.equal(normalizeReviewNote("  Approved! "), "Approved!");
});

import test from "node:test";
import assert from "node:assert/strict";

// @ts-expect-error Node's strip-types runner requires the source extension.
import { can, DEPARTMENT_SCOPED, PERM_GROUPS, type AccessMe } from "../lib/access.ts";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { buildRatingBuckets } from "../lib/attendance-feedback.ts";

test("attendance.feedback_view is department-scoped and in the events permission group", () => {
  assert.equal(DEPARTMENT_SCOPED.has("attendance.feedback_view"), true);
  assert.equal(PERM_GROUPS.events.includes("attendance.feedback_view"), true);

  const leader: AccessMe = {
    member_id: 2,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [
      { id: 11, name: "Mobile", ar_name: "تطوير التطبيقات", roles: ["leader"], permissions: ["attendance.feedback_view"] },
    ],
    permissions: ["admin.access", "events.view", "attendance.feedback_view"],
  };

  assert.equal(can(leader, "attendance.feedback_view", 11), true);
  assert.equal(can(leader, "attendance.feedback_view", 14), false);
});

test("buildRatingBuckets returns ordered 5..1 buckets with rounded percentages", () => {
  const buckets = buildRatingBuckets({
    count: 4,
    rating_distribution: { "5": 2, "4": 1, "3": 1, "2": 0, "1": 0 },
  });
  assert.deepEqual(buckets, [
    { rating: 5, count: 2, percent: 50 },
    { rating: 4, count: 1, percent: 25 },
    { rating: 3, count: 1, percent: 25 },
    { rating: 2, count: 0, percent: 0 },
    { rating: 1, count: 0, percent: 0 },
  ]);

  const empty = buildRatingBuckets({ count: 0, rating_distribution: {} });
  assert.deepEqual(
    empty.map((b) => b.percent),
    [0, 0, 0, 0, 0],
  );
});

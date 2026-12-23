import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { formatAdminDepartments, isRecommendedByMember, normalizeRecommendationNote } from "../lib/recommendations.ts";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { can, DEPARTMENT_SCOPED } from "../lib/access.ts";

test("isRecommendedByMember checks whether a specific staff member recommended the applicant", () => {
  const recs = [
    { recommended_by_id: 10 },
    { recommended_by_id: 24 },
  ];

  assert.equal(isRecommendedByMember(recs, 10), true);
  assert.equal(isRecommendedByMember(recs, 24), true);
  assert.equal(isRecommendedByMember(recs, 99), false);
  assert.equal(isRecommendedByMember(recs, null), false);
  assert.equal(isRecommendedByMember([], 10), false);
});

test("formatAdminDepartments localizes department names and translates role keys", () => {
  const depts = [
    { department_id: 1, department_name: "Development", ar_department_name: "التطوير", roles: ["leader", "member"] },
    { department_id: 2, department_name: "Design", ar_department_name: "التصميم", roles: ["vp"] },
    { department_id: 3, department_name: "Media", ar_department_name: "الإعلام", roles: ["member"] },
  ];

  const arRoles: Record<string, string> = { leader: "قائد", vp: "نائب", member: "عضو" };
  const enRoles: Record<string, string> = { leader: "Leader", vp: "VP", member: "Member" };

  assert.deepEqual(
    formatAdminDepartments(depts, "ar", (r) => arRoles[r] ?? r),
    ["التطوير (قائد)", "التصميم (نائب)", "الإعلام (عضو)"],
  );
  assert.deepEqual(
    formatAdminDepartments(depts, "en", (r) => enRoles[r] ?? r),
    ["Development (Leader)", "Design (VP)", "Media (Member)"],
  );
  assert.deepEqual(formatAdminDepartments([], "en"), []);
});

test("normalizeRecommendationNote trims whitespace and collapses empty strings to null", () => {
  assert.equal(normalizeRecommendationNote("  strong Flutter background  "), "strong Flutter background");
  assert.equal(normalizeRecommendationNote("   "), null);
  assert.equal(normalizeRecommendationNote(""), null);
});

test("submissions.recommend is club-scoped so staff can recommend on other departments' events", () => {
  assert.equal(DEPARTMENT_SCOPED.has("submissions.recommend"), false);
  const designLeader = {
    member_id: 5,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [
      { id: 21, name: "Design", ar_name: "التصميم", roles: ["leader"], permissions: ["submissions.review" as const] },
    ],
    permissions: ["admin.access" as const, "events.view" as const, "submissions.review" as const, "submissions.recommend" as const],
  };

  assert.equal(can(designLeader, "submissions.recommend", 11), true);
  assert.equal(can(designLeader, "submissions.review", 11), false);
  assert.equal(can(designLeader, "submissions.review", 21), true);
});

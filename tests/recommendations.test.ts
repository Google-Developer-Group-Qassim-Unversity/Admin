import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { formatAdminDepartments, isRecommendedByMember, normalizeRecommendationNote } from "../lib/recommendations.ts";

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

test("formatAdminDepartments localizes department names and includes roles", () => {
  const depts = [
    { department_id: 1, department_name: "Development", ar_department_name: "التطوير", roles: ["Lead"] },
    { department_id: 2, department_name: "Design", ar_department_name: "التصميم", roles: [] },
  ];

  assert.deepEqual(formatAdminDepartments(depts, "ar"), ["التطوير (Lead)", "التصميم"]);
  assert.deepEqual(formatAdminDepartments(depts, "en"), ["Development (Lead)", "Design"]);
  assert.deepEqual(formatAdminDepartments([], "en"), []);
});

test("normalizeRecommendationNote trims whitespace and collapses empty strings to null", () => {
  assert.equal(normalizeRecommendationNote("  strong Flutter background  "), "strong Flutter background");
  assert.equal(normalizeRecommendationNote("   "), null);
  assert.equal(normalizeRecommendationNote(""), null);
});

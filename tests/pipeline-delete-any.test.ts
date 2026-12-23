import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { can, canOpen, DEPARTMENT_SCOPED, PERM_GROUPS, type AccessMe } from "../lib/access.ts";

test("pipeline.delete_any is club-scoped, in pipeline group, and opens /pipeline", () => {
  assert.equal(DEPARTMENT_SCOPED.has("pipeline.delete_any"), false);
  assert.equal(PERM_GROUPS.pipeline.includes("pipeline.delete_any"), true);

  const logisticsOfficer: AccessMe = {
    member_id: 4,
    is_staff: true,
    is_super_admin: false,
    semester: null,
    departments: [
      { id: 22, name: "Logistics", ar_name: "اللوجستيات", roles: ["leader"], permissions: [] },
    ],
    permissions: ["admin.access", "pipeline.delete_any"],
  };

  assert.equal(can(logisticsOfficer, "pipeline.delete_any"), true);
  assert.equal(can(logisticsOfficer, "pipeline.delete_any", 11), true);
  assert.equal(canOpen(logisticsOfficer, "/pipeline"), true);
});

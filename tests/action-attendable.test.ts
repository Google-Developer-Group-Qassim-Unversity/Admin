import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { departmentPairActionIds, getAttendableBlockReason, isDisablingUsedAttendable } from "../lib/action-attendable.ts";

test("departmentPairActionIds collects only index 0 of each composite pair", () => {
  const ids = departmentPairActionIds([
    [{ id: 51 }, { id: 76 }],
    [{ id: 86 }, { id: 87 }],
    [{ id: 99 }],
  ]);

  assert.deepEqual([...ids], [51, 86]);
});

test("getAttendableBlockReason blocks department actions and pair department halves", () => {
  const deptHalves = new Set([51, 86]);

  assert.equal(getAttendableBlockReason("department", 10, deptHalves), "department_type");
  assert.equal(getAttendableBlockReason("department", null, deptHalves), "department_type");
  assert.equal(getAttendableBlockReason("composite", 51, deptHalves), "department_half");
  assert.equal(getAttendableBlockReason("composite", 86, deptHalves), "department_half");
});

test("getAttendableBlockReason allows member actions, bonus actions, and pair member halves", () => {
  const deptHalves = new Set([51, 86]);

  assert.equal(getAttendableBlockReason("member", 76, deptHalves), null);
  assert.equal(getAttendableBlockReason("composite", 87, deptHalves), null);
  assert.equal(getAttendableBlockReason("bonus", 108, deptHalves), null);
  assert.equal(getAttendableBlockReason("member", null, deptHalves), null);
});

test("isDisablingUsedAttendable flags turning off an attendable action that has usage", () => {
  assert.equal(isDisablingUsedAttendable(true, false, 19), true);
  assert.equal(isDisablingUsedAttendable(true, false, 0), false);
  assert.equal(isDisablingUsedAttendable(true, true, 19), false);
  assert.equal(isDisablingUsedAttendable(false, false, 19), false);
});

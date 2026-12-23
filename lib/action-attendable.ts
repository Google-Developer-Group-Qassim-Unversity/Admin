import type { Action, ActionType } from "@/lib/api-types";

/**
 * Action IDs that sit in the department half (index 0) of a composite event
 * pair. Marking one of them attendable causes Backend's `get_attendable_logs`
 * to match the department log ahead of the member attendance log.
 */
export function departmentPairActionIds(
  compositeActions: ReadonlyArray<ReadonlyArray<Pick<Action, "id">>>,
): Set<number> {
  const ids = new Set<number>();
  for (const pair of compositeActions) {
    if (pair.length >= 2 && pair[0]) {
      ids.add(pair[0].id);
    }
  }
  return ids;
}

export type AttendableBlockReason = "department_type" | "department_half";

export function getAttendableBlockReason(
  actionType: ActionType,
  actionId: number | null | undefined,
  deptHalfIds: ReadonlySet<number>,
): AttendableBlockReason | null {
  if (actionType === "department") return "department_type";
  if (actionId != null && deptHalfIds.has(actionId)) return "department_half";
  return null;
}

export function isDisablingUsedAttendable(
  wasAttendable: boolean,
  nextAttendable: boolean,
  usageCount: number,
): boolean {
  return wasAttendable && !nextAttendable && usageCount > 0;
}

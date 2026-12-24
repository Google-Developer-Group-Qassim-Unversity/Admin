import type {
  ActionWithUsage,
  CreatePointRequestPayload,
  PointRequest,
  PointRequestStatus,
} from "./api-types";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { can, type AccessMe } from "./access.ts";

export const MAX_POINT_REQUEST_TITLE = 150;
export const MAX_POINT_REQUEST_REASON = 1000;
export const MAX_REVIEW_NOTE = 500;
export const MAX_ABS_REQUEST_POINTS = 10000;

export type PointRequestFilter = "pending" | "approved" | "rejected" | "all";

export interface PointRequestFormValues {
  title: string;
  reason: string;
  recipient_type: "member" | "department";
  points: string;
  source_action_id: number | null;
  member_ids: number[];
  department_ids: number[];
  is_public: boolean;
}

export type PointRequestFieldError = "title" | "points" | "recipients" | "reason";

export function validatePointRequestForm(values: PointRequestFormValues): PointRequestFieldError[] {
  const errors: PointRequestFieldError[] = [];
  const title = values.title.trim();
  if (!title || title.length > MAX_POINT_REQUEST_TITLE) {
    errors.push("title");
  }

  const parsedPoints = Number(values.points);
  if (
    !values.points.trim() ||
    !Number.isInteger(parsedPoints) ||
    parsedPoints === 0 ||
    Math.abs(parsedPoints) > MAX_ABS_REQUEST_POINTS
  ) {
    errors.push("points");
  }

  const recipients =
    values.recipient_type === "member" ? values.member_ids : values.department_ids;
  if (recipients.length === 0) {
    errors.push("recipients");
  }

  if (values.reason.trim().length > MAX_POINT_REQUEST_REASON) {
    errors.push("reason");
  }

  return errors;
}

export function buildCreatePointRequestPayload(
  values: PointRequestFormValues,
  chosenAction?: Pick<ActionWithUsage, "id" | "points" | "action_name" | "ar_action_name"> | null,
): CreatePointRequestPayload {
  const points = Number(values.points);
  const reason = values.reason.trim();
  const isMember = values.recipient_type === "member";
  const pointsOverride = chosenAction != null ? points !== chosenAction.points : false;

  return {
    title: values.title.trim(),
    reason: reason.length > 0 ? reason : null,
    recipient_type: values.recipient_type,
    points,
    source_action_id: chosenAction?.id ?? null,
    points_override: pointsOverride,
    label_en: chosenAction?.action_name ?? null,
    label_ar: chosenAction?.ar_action_name ?? null,
    is_public: values.is_public,
    member_ids: isMember ? values.member_ids : [],
    department_ids: isMember ? [] : values.department_ids,
  };
}

export function normalizeReviewNote(note: string): string | null {
  const trimmed = note.trim();
  return trimmed.length > 0 ? trimmed.slice(0, MAX_REVIEW_NOTE) : null;
}

export function canWithdrawPointRequest(
  request: Pick<PointRequest, "status" | "requested_by_id">,
  access: AccessMe | null | undefined,
): boolean {
  if (!access || request.status !== "pending") return false;
  if (can(access, "points.request_review")) return true;
  return can(access, "points.request") && access.member_id != null && request.requested_by_id === access.member_id;
}

export function countPointRequestsByStatus(
  requests: readonly Pick<PointRequest, "status">[],
): Record<PointRequestStatus, number> {
  const counts: Record<PointRequestStatus, number> = {
    pending: 0,
    approved: 0,
    rejected: 0,
  };
  for (const r of requests) {
    counts[r.status] += 1;
  }
  return counts;
}

export function filterPointRequests(
  requests: readonly PointRequest[],
  filter: PointRequestFilter,
): PointRequest[] {
  if (filter === "all") return [...requests];
  return requests.filter((r) => r.status === filter);
}

/**
 * First Points tab a user can open when they hit `/points` (the sidebar link).
 * Staff with `points.request` (without `points.custom`) land straight on Requests
 * instead of hitting a 403 on `GET /bonuses`.
 */
export function firstAccessiblePointsRoute(access: AccessMe | null | undefined): string {
  if (access?.departments.length) return "/points";
  if (can(access, "points.custom")) return "/points/log";
  if (can(access, "points.request") || can(access, "points.request_review")) return "/points/requests";
  if (can(access, "points.catalogue")) return "/points/manage";
  if (can(access, "kpi.targets")) return "/points/targets";
  return "/points/monthly";
}

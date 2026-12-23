import type { LocationType } from "./api-types";
import type { DayMode, LocationScope } from "./pipeline-types";

export type OfficialBlockReason = "outside" | "all_online";

/**
 * True when at least one active day has a mode selected and every selected day
 * is `"online"`. Hybrid events (at least one `"on_site"` day) return false.
 */
export function isAllOnlineDayModes(
  dayModes: Record<string, DayMode> | null | undefined,
  days?: readonly string[],
): boolean {
  if (!dayModes) return false;
  const activeModes: DayMode[] =
    days && days.length > 0
      ? days.map((day) => dayModes[day]).filter((mode): mode is DayMode => mode === "on_site" || mode === "online")
      : Object.values(dayModes).filter((mode): mode is DayMode => mode === "on_site" || mode === "online");

  return activeModes.length > 0 && activeModes.every((mode) => mode === "online");
}

/**
 * Why `is_official` cannot be true on a pipeline request (mirrors Backend #88:
 * official events must be on-site at the university, hybrid on-campus allowed).
 */
export function pipelineOfficialBlockReason(params: {
  locationScope: LocationScope | null | undefined;
  dayModes: Record<string, DayMode> | null | undefined;
  days?: readonly string[];
}): OfficialBlockReason | null {
  if (params.locationScope === "outside") return "outside";
  if (isAllOnlineDayModes(params.dayModes, params.days)) return "all_online";
  return null;
}

/**
 * True when a confirmed/amended schedule turns an already-official pipeline
 * request completely online (Backend returns 422 `official_not_allowed`).
 */
export function isOfficialAllOnlineConflict(
  isOfficial: boolean | null | undefined,
  dayModes: Record<string, DayMode> | null | undefined,
  days?: readonly string[],
): boolean {
  return isOfficial === true && isAllOnlineDayModes(dayModes, days);
}

/** Direct event form: only on-site events can be marked official. */
export function isEventFormOfficialAllowed(locationType: LocationType | string): boolean {
  return locationType === "on-site";
}

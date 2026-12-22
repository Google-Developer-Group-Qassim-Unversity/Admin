import type {
  Audience,
  DayMode,
  EventRequestDetail,
  EventType,
  LogisticsConfirmation,
  PipelineTeam,
  Registration,
  TeamAction,
} from "./pipeline-types";

const ACTION_RANK: Record<TeamAction, number> = { none: 0, notify: 1, reopen: 2 };
const MAX_DAY_ROWS = 14;

const higherAction = (a: TeamAction, b: TeamAction): TeamAction => (ACTION_RANK[a] >= ACTION_RANK[b] ? a : b);

export const hhmm = (time: string | null | undefined) => (time ? time.slice(0, 5) : "");

export function daysBetween(start: string | null, end: string | null): string[] {
  if (!start || !end || end < start) return [];
  const days: string[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  if (Number.isNaN(cursor.getTime())) return [];
  while (days.length < MAX_DAY_ROWS) {
    const iso = cursor.toISOString().slice(0, 10);
    if (iso > end) break;
    days.push(iso);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function isWebLink(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const url = new URL(trimmed);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.host);
  } catch {
    return false;
  }
}

export interface AmendDraft {
  title: string;
  description: string;
  event_type: EventType | null;
  presenter_name: string;
  presenter_email: string;
  start_date: string | null;
  end_date: string | null;
  day_modes: Record<string, DayMode>;
  daily_start_time: string;
  daily_end_time: string;
  audience: Audience | null;
  registration: Registration | null;
  department_action_id: number | null;
  member_action_id: number | null;
  venue: string;
  room: string;
  meet_link: string;
}

/**
 * Build the starting values for the Amend sheet.
 *
 * Mirrors Backend `pipeline_event.confirmed_event`: Logistics' saved but unconfirmed
 * first draft (`status !== "done" && !reopened_at`) never reaches the event, so the
 * sheet starts from the request details + Logistics brief until Logistics confirms.
 */
export function initialAmendDraft(request: EventRequestDetail): AmendDraft {
  const logTask = request.tasks.find((t) => t.team === "logistics");
  const hasConfirmedLogistics =
    Boolean(logTask?.deliverable) && (logTask?.status === "done" || Boolean(logTask?.reopened_at));
  const conf = (hasConfirmedLogistics ? logTask?.deliverable : null) as Partial<LogisticsConfirmation> | null;
  const brief = (logTask?.brief ?? null) as { venue?: string | null; room?: string | null } | null;

  const start = conf?.start_date ?? request.start_date;
  const end = conf?.end_date ?? request.end_date;
  const days = daysBetween(start, end);
  const rawModes = conf?.day_modes ?? request.details.day_modes ?? {};
  const fallbackMode: DayMode = (Object.values(rawModes)[0] as DayMode | undefined) ?? "on_site";
  const modes: Record<string, DayMode> = {};
  for (const day of days) {
    modes[day] = (rawModes[day] as DayMode | undefined) ?? fallbackMode;
  }

  const draft: AmendDraft = {
    title: request.details.title ?? request.title ?? "",
    description: conf?.description ?? request.details.description ?? "",
    event_type: conf?.event_type ?? request.details.event_type ?? null,
    presenter_name: request.details.presenter_name ?? "",
    presenter_email: request.details.presenter_email ?? "",
    start_date: start,
    end_date: end,
    day_modes: modes,
    daily_start_time: hhmm(conf?.daily_start_time ?? request.details.daily_start_time),
    daily_end_time: hhmm(conf?.daily_end_time ?? request.details.daily_end_time),
    audience: request.details.audience ?? null,
    registration: request.details.registration ?? null,
    department_action_id: request.details.department_action_id ?? null,
    member_action_id: request.details.member_action_id ?? null,
    venue: conf?.venue ?? brief?.venue ?? "",
    room: conf?.room ?? brief?.room ?? "",
    meet_link: conf?.meet_link ?? "",
  };
  return request.stage === "published" && request.event ? withLiveEvent(draft, request.event, rawModes) : draft;
}

/**
 * A published event may have been edited on the Events page, so the sheet starts from what members
 * see. Mirrors Backend `pipeline_amendment._pull_from_event`, which does the same before amending.
 */
export function withLiveEvent(
  draft: AmendDraft,
  event: NonNullable<EventRequestDetail["event"]>,
  rawModes: Record<string, DayMode | string>,
): AmendDraft {
  // Wall-clock Riyadh times, "YYYY-MM-DDTHH:MM:SS".
  const start = event.start_datetime.slice(0, 10);
  const end = event.end_datetime.slice(0, 10);
  const days = daysBetween(start, end);
  const online = event.location_type === "online";
  const modes: Record<string, DayMode> = {};
  for (const day of days) modes[day] = online ? "online" : ((rawModes[day] as DayMode | undefined) ?? "on_site");
  if (!online && !Object.values(modes).includes("on_site")) for (const day of days) modes[day] = "on_site";
  const place = online || !event.location || event.location.trim() === "-" ? [] : event.location.split("·", 2);
  return {
    ...draft,
    title: event.name,
    description: event.description ?? "",
    start_date: start,
    end_date: end,
    day_modes: modes,
    daily_start_time: hhmm(event.start_datetime.slice(11)),
    daily_end_time: hhmm(event.end_datetime.slice(11)),
    venue: place[0]?.trim() ?? "",
    room: place[1]?.trim() ?? "",
    meet_link: event.meeting_url ?? "",
  };
}

/** Mirror Backend `pipeline_amendment.compute_impact` so preview matches server behavior. */
export function computeSmartImpact(
  request: EventRequestDetail,
  changedFields: Set<string>,
  actorIsLogistics: boolean,
): Record<PipelineTeam, TeamAction> {
  const result: Record<PipelineTeam, TeamAction> = { design: "none", logistics: "none", media: "none" };
  if (changedFields.size === 0) return result;
  const tasks = new Map(request.tasks.map((t) => [t.team, t]));

  const suggest = (team: PipelineTeam, whenDone: TeamAction, whenOpen: TeamAction) => {
    const task = tasks.get(team);
    if (!task || task.status === "brief") return;
    const action = task.status === "done" ? whenDone : whenOpen;
    result[team] = higherAction(result[team], action);
  };

  if (["start_date", "end_date", "daily_start_time", "daily_end_time"].some((f) => changedFields.has(f))) {
    suggest("design", "reopen", "notify");
    suggest("logistics", actorIsLogistics ? "notify" : "reopen", "notify");
    suggest("media", "reopen", "notify");
  }
  if (changedFields.has("day_modes")) {
    suggest("design", "reopen", "notify");
    suggest("logistics", actorIsLogistics ? "notify" : "reopen", "notify");
    suggest("media", "reopen", "notify");
  }
  if (changedFields.has("venue")) {
    suggest("design", "reopen", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("room") && !changedFields.has("venue")) {
    suggest("design", "notify", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("meet_link")) {
    suggest("logistics", "notify", "notify");
  }
  if (changedFields.has("title") || changedFields.has("event_type")) {
    suggest("design", "reopen", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "reopen", "notify");
  }
  if (changedFields.has("description") || changedFields.has("presenter_name")) {
    suggest("design", "notify", "notify");
    suggest("logistics", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("registration")) {
    suggest("design", "notify", "notify");
    suggest("media", "notify", "notify");
  }
  if (changedFields.has("audience")) {
    suggest("design", "notify", "notify");
    suggest("logistics", "notify", "notify");
  }
  return result;
}

/**
 * Mirror Backend `pipeline_amendment.amend` mode-switch requirements: when the event is live
 * or Logistics stays confirmed (not reopened), switching modes or editing place/link requires
 * a venue for on-site days and a valid Meet link for online days.
 */
export function amendConfirmationMissing(params: {
  request: EventRequestDetail;
  form: Pick<AmendDraft, "start_date" | "end_date" | "day_modes" | "venue" | "meet_link">;
  changedFields: ReadonlySet<string>;
  logisticsAction: TeamAction;
}): { venue: boolean; meet_link: boolean } {
  const logTask = params.request.tasks.find((t) => t.team === "logistics");
  const isPublished = params.request.stage === "published";
  const logisticsStaysConfirmed =
    isPublished || (logTask?.status === "done" && params.logisticsAction !== "reopen");
  if (!logisticsStaysConfirmed) return { venue: false, meet_link: false };

  const days = daysBetween(params.form.start_date, params.form.end_date);
  const activeModes = new Set(days.map((d) => params.form.day_modes[d]).filter(Boolean));
  const modeOrVenueChanged = params.changedFields.has("day_modes") || params.changedFields.has("venue");
  const modeOrLinkChanged = params.changedFields.has("day_modes") || params.changedFields.has("meet_link");

  return {
    venue: modeOrVenueChanged && activeModes.has("on_site") && !params.form.venue.trim(),
    meet_link: modeOrLinkChanged && activeModes.has("online") && !isWebLink(params.form.meet_link),
  };
}

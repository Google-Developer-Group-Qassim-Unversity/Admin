import type { Event } from "./api-types";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { resolveEffectiveRegistration, resolveLifecycleState } from "./event-lifecycle.ts";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { parseLocalDateTime } from "./utils.ts";
import type { EventRequestSummary, PersonRef, PipelineTeam, TaskState } from "./pipeline-types";

/**
 * One event from the day it is booked to the day it is closed, whichever table
 * it lives in: a request while it is prepared, an event once it is out. Every
 * list, card and event header reads this, so an event says the same thing
 * about itself everywhere.
 */

/** The five stops every event passes, in order. */
export const STOPS = ["prep", "applicants", "attendance", "points", "wrap"] as const;
export type Stop = (typeof STOPS)[number];
/** `at` for an event that has passed all of them. */
export const FINISHED = STOPS.length;

/**
 * yellow: your turn. red: your turn and it is late, returned or on a clock.
 * blue: someone else has it, or it only waits for its day. green: happening now, or finished.
 */
export type JourneyTone = "yellow" | "red" | "blue" | "green";

/** A message key under `journey.say`, with what it needs. */
export interface Say {
  key: string;
  values?: Record<string, string | number>;
  /** Teams named in the line; the reader's language joins them. */
  teams?: PipelineTeam[];
}

export interface Journey {
  id: string;
  title: string | null;
  href: string;
  image: string | null;
  departmentId: number | null;
  departmentName: string | null;
  departmentArName: string | null;
  /** The event's own dates, in order. Empty when its days were lost. */
  dates: string[];
  /** "HH:MM" of the first day. */
  time: string | null;
  /** 0 to 4 for the stop it is at; `FINISHED` once all are behind it. */
  at: number;
  tone: JourneyTone;
  say: Say;
  /** What the reader does next, when it is their turn. Key under `journey.do`. */
  action: { key: string; href: string } | null;
  /** When the reader's turn runs out (ISO, UTC). */
  due: string | null;
  /** Who has it now, when it is not the reader. */
  holders: { team: PipelineTeam; by: PersonRef | null; expectedOn: string | null; since: string | null }[];
  /** Since when it has waited where it is now. */
  since: string | null;
  request: EventRequestSummary | null;
  event: Event | null;
}

export interface Reader {
  ownsDepartment: (id: number) => boolean;
  ownsTeam: (team: PipelineTeam) => boolean;
}

const SOON_MS = 3 * 86_400_000;
/** After this long, an event nobody took attendance for is history, not work. */
const ATTENDANCE_CHASE_MS = 14 * 86_400_000;
/** After this long, certificates nobody sent stop being anyone's turn. The event's last stop still sends them. */
const CERTIFICATE_CHASE_MS = 30 * 86_400_000;
const ABANDONED_MS = 14 * 86_400_000;

/** A draft that lost its days weeks ago and was never booked again. Lists keep it; nothing asks about it. */
export const isAbandoned = (r: Pick<EventRequestSummary, "stage" | "undated_reason" | "requested_at">, now: number) =>
  r.stage === "draft" && Boolean(r.undated_reason) && now - Date.parse(r.requested_at) > ABANDONED_MS;

function datesBetween(start: string | null, end: string | null): string[] {
  if (!start) return [];
  const out = [start];
  const last = Date.parse(`${end ?? start}T00:00:00Z`);
  for (let t = Date.parse(`${start}T00:00:00Z`) + 86_400_000; t <= last; t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

const holder = (s: TaskState) => ({
  team: s.team,
  by: s.taken_by ?? null,
  expectedOn: s.expected_on ?? null,
  since: s.opened_at,
});

/** A request that is still being prepared. Null once it is published (its event speaks for it) or cancelled. */
export function journeyOfRequest(r: EventRequestSummary, reader: Reader, now: number): Journey | null {
  if (r.stage === "published" || r.stage === "cancelled") return null;
  const mine = reader.ownsDepartment(r.department.id);
  const href = `/pipeline/requests/${r.id}`;
  const base = {
    id: `r-${r.id}`,
    title: r.title,
    href,
    image: r.poster_url ?? null,
    departmentId: r.department.id,
    departmentName: r.department.name,
    departmentArName: r.department.ar_name,
    dates: datesBetween(r.start_date, r.end_date),
    time: r.daily_start_time?.slice(0, 5) ?? null,
    at: 0,
    due: null,
    holders: [],
    since: r.submitted_at ?? r.requested_at,
    request: r,
    event: null,
  } satisfies Partial<Journey>;
  const yours = (tone: JourneyTone, say: Say, action: string, due: string | null = null): Journey => ({
    ...base,
    tone,
    say,
    action: { key: action, href },
    due,
  });
  const theirs = (say: Say, holders: Journey["holders"] = []): Journey => ({ ...base, tone: "blue", say, action: null, holders });

  if (r.stage === "draft") {
    const lost = !r.start_date || Boolean(r.undated_reason) || (!!r.hold_expires_at && Date.parse(r.hold_expires_at) <= now);
    if (!mine) return theirs({ key: lost ? "lostTheirs" : "draftTheirs" });
    return lost ? yours("red", { key: "lost" }, "redate") : yours("red", { key: "held" }, "complete", r.hold_expires_at);
  }
  if (r.stage === "returned") {
    return mine ? yours("red", { key: "returned" }, "fix", r.return_due_at ?? null) : theirs({ key: "returnedTheirs" });
  }
  if (r.stage === "ready") return mine ? yours("yellow", { key: "ready" }, "publish") : theirs({ key: "readyTheirs" });

  const states = (r.task_states ?? []).filter((s) => s.status === "open");
  const open: TaskState[] = states.length
    ? states
    : (r.stage === "media" ? (["media"] as const) : (["design", "logistics"] as const)).map((team) => ({
        team,
        status: "open" as const,
        opened_at: null,
        done_at: null,
      }));
  const ours = open.find((s) => reader.ownsTeam(s.team));
  if (ours) return { ...yours("yellow", { key: `task.${ours.team}` }, ours.team), since: ours.opened_at };
  const teams = open.map((s) => s.team);
  const named = open.length === 1 && open[0].taken_by ? open[0].taken_by.name : null;
  return {
    ...theirs(named ? { key: "withPerson", values: { name: named }, teams } : { key: "with", teams }, open.map(holder)),
    since: open.map((s) => s.opened_at).filter((at): at is string => !!at).sort()[0] ?? base.since,
  };
}

/** An event that is out, or a draft made without the pipeline. Null when cancelled or held by a request. */
export function journeyOfEvent(
  e: Event,
  reader: Reader,
  now: number,
  /** Certificates earned and not sent, where known. */
  certificates = 0,
): Journey | null {
  if (e.status === "cancelled" || e.in_pipeline_request_id) return null;
  const mine = e.department_id != null && reader.ownsDepartment(e.department_id);
  const root = `/events/${e.id}`;
  const start = parseLocalDateTime(e.start_datetime).getTime();
  const end = parseLocalDateTime(e.end_datetime).getTime();
  const base = {
    id: `e-${e.id}`,
    title: e.name,
    href: root,
    image: e.image_url?.startsWith("http") ? e.image_url : null,
    departmentId: e.department_id ?? null,
    departmentName: e.department_name ?? null,
    departmentArName: e.department_ar_name ?? null,
    dates: e.days?.length ? e.days.map((d) => d.date) : [e.start_datetime.slice(0, 10)],
    time: e.start_datetime.slice(11, 16),
    due: null,
    holders: [],
    since: null,
    request: null,
    event: e,
  } satisfies Partial<Journey>;
  const step = (at: number, tone: JourneyTone, key: string, action?: [string, string], values?: Say["values"]): Journey => ({
    ...base,
    // It opens where it stands: a live event on its attendance.
    href: action && mine ? `${root}${action[1]}` : root,
    at,
    tone: tone === "yellow" && !mine ? "blue" : tone,
    say: { key, values },
    action: action && mine ? { key: action[0], href: `${root}${action[1]}` } : null,
  });

  const state = resolveLifecycleState(e, now);
  if (state === "draft") {
    // A draft whose day has passed is history: nobody is waiting on it.
    if (end < now) return step(FINISHED, "blue", "oldDraft");
    return step(0, start - now <= SOON_MS ? "red" : "yellow", "directDraft", ["finishDraft", ""]);
  }
  if (state === "live") return step(2, "green", "live", ["attend", "/attendance"]);
  if (state === "ended") {
    if (certificates > 0 && now - end < CERTIFICATE_CHASE_MS) return step(4, "yellow", "certificates", ["wrap", "/content"], { count: certificates });
    if (e.attendance_count === 0 && now - end < ATTENDANCE_CHASE_MS) return step(2, "yellow", "noAttendance", ["attend", "/attendance"]);
    return step(FINISHED, "green", "finished");
  }
  const registration = resolveEffectiveRegistration(e, now);
  if (registration === "not_open") return step(1, "yellow", "registrationNotOpen", ["openRegistration", "/responses"]);
  if (registration === "open") {
    const soon = start - now <= SOON_MS;
    return step(1, soon ? "yellow" : "blue", soon && mine ? "registrationSoon" : "registrationOpen", soon ? ["review", "/responses"] : undefined);
  }
  return step(1, "blue", registration === "none" ? "openDoor" : "registrationClosed");
}

const firstDate = (j: Journey) => j.dates[0] ?? "9";

/** Most urgent first: what is happening now, what runs out, what is late, then by date. */
export function byUrgency(a: Journey, b: Journey): number {
  const rank = (j: Journey) => (!j.action ? 9 : j.at === 2 && j.tone === "green" ? 0 : j.due ? 1 : j.tone === "red" ? 2 : 3);
  return rank(a) - rank(b) || (a.due ?? "9").localeCompare(b.due ?? "9") || firstDate(a).localeCompare(firstDate(b));
}

export const byDate = (a: Journey, b: Journey) => firstDate(a).localeCompare(firstDate(b));

/** Longest wait first. */
export const byWait = (a: Journey, b: Journey) => (a.since ?? "9").localeCompare(b.since ?? "9");

/** The part of `at` a phone's progress bar fills. */
export const progressOf = (at: number) => (at >= FINISHED ? 1 : (at + 0.5) / STOPS.length);

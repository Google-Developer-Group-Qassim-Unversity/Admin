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

/**
 * The real steps of an event, in order. The department writes three forms and
 * sends them; Design then Media, and Logistics beside them, do their work; the
 * department publishes; then comes the event itself.
 */
export const STEPS = [
  "event",
  "design_brief",
  "logistics_brief",
  "send",
  "design",
  "logistics",
  "media",
  "publish",
  "applicants",
  "attendance",
  "points",
  "wrap",
] as const;
export type Step = (typeof STEPS)[number];

/** The steps done on the request, before the event has pages of its own. */
export const REQUEST_STEPS = STEPS.slice(0, 8);
export type FormStep = "event" | "design_brief" | "logistics_brief";
/** Each form the department writes, and what `forms_left` and its fields call it. */
export const FORMS: { step: FormStep; form: "event" | "design" | "logistics" }[] = [
  { step: "event", form: "event" },
  { step: "design_brief", form: "design" },
  { step: "logistics_brief", form: "logistics" },
];
export const TEAM_STEPS = ["design", "logistics", "media"] as const satisfies readonly PipelineTeam[];
export const isTeamStep = (step: Step): step is PipelineTeam => (TEAM_STEPS as readonly Step[]).includes(step);
export const isFormStep = (step: Step): step is FormStep => FORMS.some((f) => f.step === step);

/**
 * done and later are behind and ahead. The others are happening now: on the
 * reader (`mine`), on someone else or waiting for its day (`theirs`), sent back
 * by Design (`back`), or the event itself (`live`). Teams work side by side, so
 * several steps can be now at once.
 */
export type StepState = "done" | "mine" | "theirs" | "back" | "live" | "later";
/** A step the event never has is left out: one made without the teams has no briefs. */
export type Line = Partial<Record<Step, StepState>>;

export const isNow = (state: StepState | undefined) => !!state && state !== "done" && state !== "later";
export const stepsNow = (line: Line) => STEPS.filter((step) => isNow(line[step]));
/** The one step to show when only one fits: the reader's own first. */
export const stepNow = (line: Line): Step | undefined => {
  const now = stepsNow(line);
  return now.find((step) => line[step] !== "theirs") ?? now[0];
};
/** Where it stopped, with nothing happening: for an event that was cancelled. */
export const stopped = (line: Line): Line =>
  Object.fromEntries(Object.entries(line).map(([step, state]) => [step, isNow(state) ? "later" : state]));

export type Chapter = "request" | "teams" | "prep" | "event";
const EVENT_STEPS: Step[] = ["applicants", "attendance", "points", "wrap"];
/** The steps in the groups a line shows them in. An event made without the teams prepares in one short group. */
export function chaptersOf(line: Line): { key: Chapter; steps: Step[] }[] {
  const event = { key: "event" as const, steps: EVENT_STEPS };
  if (!line.send) return [{ key: "prep", steps: ["event", "publish"] }, event];
  return [
    { key: "request", steps: ["event", "design_brief", "logistics_brief", "send"] },
    { key: "teams", steps: ["design", "logistics", "media", "publish"] },
    event,
  ];
}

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
  /** Where each of its steps stands. */
  line: Line;
  /** Closed, or a draft whose day passed: nothing about it is waiting on anyone. */
  over: boolean;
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

const lineOf = (done: readonly Step[], now: Partial<Record<Step, StepState>>, steps: readonly Step[] = STEPS): Line =>
  Object.fromEntries(steps.map((step) => [step, now[step] ?? (done.includes(step) ? "done" : "later")]));

/** The days are gone: never picked again, or their 24 hours ran out. */
export const lostDays = (r: Pick<EventRequestSummary, "stage" | "start_date" | "undated_reason" | "hold_expires_at">, now: number) =>
  r.stage === "draft" && (!r.start_date || Boolean(r.undated_reason) || (!!r.hold_expires_at && Date.parse(r.hold_expires_at) <= now));

/** What the teams have in hand, before the request is ready. An older API gives no task states: read them off the stage. */
function openTasks(r: EventRequestSummary): TaskState[] {
  const states = (r.task_states ?? []).filter((s) => s.status === "open");
  if (states.length) return states;
  const teams: PipelineTeam[] = r.stage === "media" ? ["media"] : r.stage === "in_review" ? ["design", "logistics"] : [];
  return teams.map((team) => ({ team, status: "open", opened_at: null, done_at: null }));
}

/** Where each step of a request stands. After it is out, only what a team was asked to redo is still open. */
export function lineOfRequest(r: EventRequestSummary, reader: Reader, now: number): Line {
  const department: StepState = reader.ownsDepartment(r.department.id) ? "mine" : "theirs";
  const written: Step[] = ["event", "design_brief", "logistics_brief"];
  const teams: Partial<Record<Step, StepState>> = {};
  for (const s of r.task_states ?? []) if (s.status === "done") teams[s.team] = "done";
  if (r.stage === "draft" || r.stage === "returned") {
    const left = new Set(r.forms_left);
    if (lostDays(r, now)) left.add("event");
    const done = FORMS.filter((f) => !left.has(f.form)).map((f) => f.step);
    if (r.stage === "returned") {
      for (const s of openTasks(r)) teams[s.team] = reader.ownsTeam(s.team) ? "mine" : "theirs";
      return lineOf(done, { ...teams, design_brief: "back" });
    }
    return lineOf(done, { [FORMS.find((f) => left.has(f.form))?.step ?? "send"]: department });
  }
  if (r.stage === "cancelled") return lineOf(r.submitted_at ? [...written, "send"] : [], teams);
  for (const s of openTasks(r)) teams[s.team] = reader.ownsTeam(s.team) ? "mine" : "theirs";
  const sent: Step[] = [...written, "send"];
  if (r.stage === "ready") return lineOf(sent, { ...teams, publish: department });
  if (r.stage === "published") return lineOf(REQUEST_STEPS, teams);
  return lineOf(sent, teams);
}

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
    line: lineOfRequest(r, reader, now),
    over: false,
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
    const lost = lostDays(r, now);
    const filled = !lost && r.forms_left?.length === 0;
    if (!mine) return theirs({ key: lost ? "lostTheirs" : filled ? "filledTheirs" : "draftTheirs" });
    if (lost) return yours("red", { key: "lost" }, "redate");
    return yours("red", { key: filled ? "filled" : "held" }, filled ? "send" : "complete", r.hold_expires_at);
  }
  if (r.stage === "returned") {
    return mine ? yours("red", { key: "returned" }, "fix", r.return_due_at ?? null) : theirs({ key: "returnedTheirs" });
  }
  if (r.stage === "ready") return mine ? yours("yellow", { key: "ready" }, "publish") : theirs({ key: "readyTheirs" });

  const open = openTasks(r);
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
  const steps: readonly Step[] = e.pipeline_request_id ? STEPS : ["event", "publish", ...EVENT_STEPS];
  /** The event at `at`, with every step before it behind; `null` once nothing is left. */
  const step = (at: Step | null, tone: JourneyTone, key: string, action?: [string, string], values?: Say["values"]): Journey => {
    const yours = !!action && mine;
    const state: StepState = tone === "green" ? "live" : yours ? "mine" : "theirs";
    return {
      ...base,
      // It opens where it stands: a live event on its attendance.
      href: yours ? `${root}${action[1]}` : root,
      line: lineOf(at ? STEPS.slice(0, STEPS.indexOf(at)) : STEPS, at ? { [at]: state } : {}, steps),
      over: !at,
      tone: tone === "yellow" && !mine ? "blue" : tone,
      say: { key, values },
      action: yours ? { key: action[0], href: `${root}${action[1]}` } : null,
    };
  };

  const state = resolveLifecycleState(e, now);
  if (state === "draft") {
    // A draft whose day has passed is history: nobody is waiting on it, and it never went out.
    if (end < now) return { ...step(null, "blue", "oldDraft"), line: lineOf(["event"], {}, steps) };
    return step("publish", start - now <= SOON_MS ? "red" : "yellow", "directDraft", ["finishDraft", ""]);
  }
  if (state === "live") return step("attendance", "green", "live", ["attend", "/attendance"]);
  if (state === "ended") {
    if (certificates > 0 && now - end < CERTIFICATE_CHASE_MS) return step("wrap", "yellow", "certificates", ["wrap", "/content"], { count: certificates });
    if (e.attendance_count === 0) {
      if (now - end < ATTENDANCE_CHASE_MS) return step("attendance", "yellow", "noAttendance", ["attend", "/attendance"]);
      // Closed without anyone's attendance: those steps never happened, so they are not ticked.
      const finished = step(null, "green", "finished");
      return { ...finished, line: { ...finished.line, attendance: "later", points: "later", wrap: "later" } };
    }
    return step(null, "green", "finished");
  }
  const registration = resolveEffectiveRegistration(e, now);
  if (registration === "not_open") return step("applicants", "yellow", "registrationNotOpen", ["openRegistration", "/responses"]);
  if (registration === "open") {
    const soon = start - now <= SOON_MS;
    return step("applicants", soon ? "yellow" : "blue", soon && mine ? "registrationSoon" : "registrationOpen", soon ? ["review", "/responses"] : undefined);
  }
  // Nobody left to accept: what comes next is the day itself.
  return step("attendance", "blue", registration === "none" ? "openDoor" : "registrationClosed");
}

const firstDate = (j: Journey) => j.dates[0] ?? "9";

/** Most urgent first: what is happening now, what runs out, what is late, then by date. */
export function byUrgency(a: Journey, b: Journey): number {
  const rank = (j: Journey) => (!j.action ? 9 : j.tone === "green" ? 0 : j.due ? 1 : j.tone === "red" ? 2 : 3);
  return rank(a) - rank(b) || (a.due ?? "9").localeCompare(b.due ?? "9") || firstDate(a).localeCompare(firstDate(b));
}

export const byDate = (a: Journey, b: Journey) => firstDate(a).localeCompare(firstDate(b));

/** Longest wait first. */
export const byWait = (a: Journey, b: Journey) => (a.since ?? "9").localeCompare(b.since ?? "9");

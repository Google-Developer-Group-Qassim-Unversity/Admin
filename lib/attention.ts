import type { Event, Semester } from "./api-types";
import type { Urgency } from "../components/status-badge";

export type AttentionKind = "liveNow" | "draftSoon" | "draft" | "registrationSoon" | "certificates";

export interface AttentionItem {
  id: string;
  kind: AttentionKind;
  urgency: Urgency;
  event: Event;
  /** Calendar days since ended, days old, or days remaining — whichever the kind is about. */
  days: number;
  /** Certificates still to send, for the "certificates" kind only. */
  count?: number;
  href: string;
}

export interface AttentionResult {
  items: AttentionItem[];
  /** Past or previous-semester manual drafts tucked into the collapsed footer link. */
  oldDraftsCount: number;
}

const DAY_MS = 86_400_000;
const DRAFT_STALE_DAYS = 3;
const STARTING_SOON_DAYS = 3;

function parseNaive(dateString: string): Date {
  const clean = dateString.replace(/Z$|([+-]\d{2}:?\d{2})$/, "");
  return new Date(clean);
}

function startOfLocalDayMs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Whole calendar days from `from` to `to` (positive when `to` is on a later calendar date). */
export function calendarDaysBetween(from: Date, to: Date): number {
  return Math.round((startOfLocalDayMs(to) - startOfLocalDayMs(from)) / DAY_MS);
}

function isCustom(event: Pick<Event, "location_type">): boolean {
  return event.location_type === "none" || event.location_type === "hidden";
}

function eventPhase(event: Pick<Event, "start_datetime" | "end_datetime" | "phase">, nowMs: number): "upcoming" | "live" | "ended" {
  if (event.phase === "upcoming" || event.phase === "live" || event.phase === "ended") {
    return event.phase;
  }
  const start = parseNaive(event.start_datetime).getTime();
  const end = parseNaive(event.end_datetime).getTime();
  if (nowMs < start) return "upcoming";
  if (nowMs <= end) return "live";
  return "ended";
}

function isRegistrationOpen(event: Event, nowMs: number): boolean {
  if (typeof event.is_registration_open === "boolean") {
    return event.is_registration_open;
  }
  if (event.effective_registration_status) {
    return event.effective_registration_status === "open";
  }
  if (!event.form_type || event.form_type === "none") return false;
  if (event.status !== "published") return false;
  if (nowMs > parseNaive(event.end_datetime).getTime()) return false;
  return event.registration_status === "open";
}

/** Semester ids that ended before the current semester started. */
export function pastSemesterIds(semesters?: Semester[]): Set<string> {
  if (!semesters?.length) return new Set();
  const current = semesters.find((s) => s.is_current);
  if (!current) return new Set();
  return new Set(
    semesters
      .filter((s) => !s.is_current && s.start_date < current.start_date)
      .map((s) => s.id),
  );
}

/**
 * Operational work waiting on an admin right now, derived from the events list:
 *   1. Live now (published + live) → take attendance
 *   2. Draft starting soon (manual draft, not ended, starting within 3 calendar days) → publish now
 *   3. Registration open & starting soon (published + upcoming + registration open) → review responses
 *   4. Stale drafts (current/future manual draft, not ended, created 3+ calendar days ago) → finish setup
 *   5. Certificates ready to send (published + ended with unsent eligible certificates)
 *
 * Drafts held by an active pipeline request (`in_pipeline_request_id`) are skipped:
 * the pipeline widgets track them and `/events/[id]/manage` is read-only until publish.
 * Past or previous-semester manual drafts are counted separately in `oldDraftsCount`.
 */
export function buildAttention({
  events,
  now,
  semesters,
  certificateCounts,
}: {
  events: Event[];
  now: Date;
  semesters?: Semester[];
  certificateCounts?: Map<number, number>;
}): AttentionResult {
  const nowMs = now.getTime();
  const pastSemesters = pastSemesterIds(semesters);
  const items: AttentionItem[] = [];
  let oldDraftsCount = 0;

  for (const event of events) {
    if (isCustom(event) || event.status === "cancelled") continue;

    const start = parseNaive(event.start_datetime);
    const end = parseNaive(event.end_datetime);
    const phase = eventPhase(event, nowMs);

    if (event.status === "published" && phase === "live") {
      items.push({
        id: `live-${event.id}`,
        kind: "liveNow",
        urgency: "done",
        event,
        days: 0,
        href: `/events/${event.id}/attendance`,
      });
      continue;
    }

    if (event.status === "draft") {
      if (event.in_pipeline_request_id) continue;

      const isPast = end.getTime() < nowMs;
      const isPastSemester = Boolean(event.semester_id && pastSemesters.has(event.semester_id));
      if (isPast || isPastSemester) {
        oldDraftsCount += 1;
        continue;
      }

      const until = calendarDaysBetween(now, start);
      if (until <= STARTING_SOON_DAYS) {
        items.push({
          id: `draft-soon-${event.id}`,
          kind: "draftSoon",
          urgency: "overdue",
          event,
          days: Math.max(0, until),
          href: `/events/${event.id}/manage`,
        });
        continue;
      }

      const age = calendarDaysBetween(parseNaive(event.created_at), now);
      if (age >= DRAFT_STALE_DAYS) {
        items.push({
          id: `draft-${event.id}`,
          kind: "draft",
          urgency: "waiting",
          event,
          days: age,
          href: `/events/${event.id}/manage`,
        });
      }
      continue;
    }

    if (event.status === "published" && phase === "upcoming" && isRegistrationOpen(event, nowMs)) {
      const until = calendarDaysBetween(now, start);
      if (until >= 0 && until <= STARTING_SOON_DAYS) {
        items.push({
          id: `reg-soon-${event.id}`,
          kind: "registrationSoon",
          urgency: "waiting",
          event,
          days: until,
          href: `/events/${event.id}/responses`,
        });
      }
    }
  }

  if (certificateCounts?.size) {
    const byId = new Map(events.map((e) => [e.id, e]));
    for (const [eventId, outstanding] of certificateCounts) {
      if (outstanding <= 0) continue;
      const event = byId.get(eventId);
      if (!event) continue;
      items.push({
        id: `certs-${event.id}`,
        kind: "certificates",
        urgency: "info",
        event,
        days: Math.max(0, calendarDaysBetween(parseNaive(event.end_datetime), now)),
        count: outstanding,
        href: `/events/${event.id}/attendance`,
      });
    }
  }

  const rank: Record<AttentionKind, number> = {
    liveNow: 0,
    draftSoon: 1,
    registrationSoon: 2,
    draft: 3,
    certificates: 4,
  };
  items.sort((a, b) => rank[a.kind] - rank[b.kind] || a.days - b.days);

  return { items, oldDraftsCount };
}

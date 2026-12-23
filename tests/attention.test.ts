import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { buildAttention, calendarDaysBetween } from "../lib/attention.ts";
import type { Event, Semester } from "../lib/api-types";

const NOW = new Date("2026-12-07T10:48:00");

const SEMESTERS: Semester[] = [
  {
    id: "sem-471",
    term: "first",
    hijri_year: 47,
    academic_year_start: 2025,
    hijri_code: 471,
    gregorian_code: 251,
    name: "Fall 2025",
    start_date: "2025-08-24",
    end_date: "2026-01-17",
    is_current: false,
    is_public: true,
  },
  {
    id: "sem-481",
    term: "first",
    hijri_year: 48,
    academic_year_start: 2026,
    hijri_code: 481,
    gregorian_code: 261,
    name: "Fall 2026",
    start_date: "2026-08-23",
    end_date: "2026-12-17",
    is_current: true,
    is_public: true,
  },
  {
    id: "sem-482",
    term: "second",
    hijri_year: 48,
    academic_year_start: 2026,
    hijri_code: 482,
    gregorian_code: 262,
    name: "Spring 2027",
    start_date: "2027-01-18",
    end_date: "2027-05-31",
    is_current: false,
    is_public: true,
  },
];

function makeEvent(overrides: Partial<Event> = {}): Event {
  return {
    id: 1,
    name: "Test Event",
    description: null,
    location_type: "online",
    location: "Online",
    start_datetime: "2026-12-09T09:30:00",
    end_datetime: "2026-12-09T11:00:00",
    days: [{ id: "day-1", date: "2026-12-09", starts_at: "2026-12-09T09:30:00", ends_at: "2026-12-09T11:00:00" }],
    status: "draft",
    level: "beginner",
    image_url: null,
    meeting_url: null,
    is_official: true,
    created_at: "2026-12-01T10:00:00",
    semester_id: "sem-481",
    ...overrides,
  };
}

test("calendarDaysBetween uses calendar dates rather than 24-hour chunks", () => {
  assert.equal(calendarDaysBetween(new Date("2026-12-07T10:48:00"), new Date("2026-12-09T09:30:00")), 2);
  assert.equal(calendarDaysBetween(new Date("2026-12-07T22:00:00"), new Date("2026-12-08T08:00:00")), 1);
  assert.equal(calendarDaysBetween(new Date("2026-12-07T08:00:00"), new Date("2026-12-07T20:00:00")), 0);
});

test("pipeline-held drafts are excluded from both items and oldDraftsCount", () => {
  const heldSoon = makeEvent({ id: 563, start_datetime: "2026-12-08T16:00:00", end_datetime: "2026-12-08T17:00:00", in_pipeline_request_id: "req-1" });
  const heldPast = makeEvent({ id: 554, start_datetime: "2026-11-13T16:00:00", end_datetime: "2026-11-13T17:00:00", in_pipeline_request_id: "req-2" });

  const result = buildAttention({ events: [heldSoon, heldPast], now: NOW, semesters: SEMESTERS });
  assert.equal(result.items.length, 0);
  assert.equal(result.oldDraftsCount, 0);
});

test("past manual drafts and past-semester drafts move to oldDraftsCount", () => {
  const pastThisSemester = makeEvent({ id: 540, start_datetime: "2026-12-01T11:00:00", end_datetime: "2026-12-01T12:30:00", created_at: "2026-11-29T19:00:00" });
  const pastSemesterFutureDate = makeEvent({ id: 248, semester_id: "sem-471", start_datetime: "2026-12-10T10:00:00", end_datetime: "2026-12-10T12:00:00" });
  const futureSemesterDraft = makeEvent({ id: 700, semester_id: "sem-482", start_datetime: "2027-02-01T10:00:00", end_datetime: "2027-02-01T12:00:00", created_at: "2026-12-01T10:00:00" });

  const result = buildAttention({
    events: [pastThisSemester, pastSemesterFutureDate, futureSemesterDraft],
    now: NOW,
    semesters: SEMESTERS,
  });
  assert.equal(result.oldDraftsCount, 2);
  assert.deepEqual(result.items.map((i) => i.event.id), [700]);
  assert.equal(result.items[0].kind, "draft");
});

test("manual upcoming drafts classify by calendar days and staleness", () => {
  const soon = makeEvent({ id: 519, start_datetime: "2026-12-09T09:30:00", end_datetime: "2026-12-10T11:00:00" });
  const stale = makeEvent({ id: 520, start_datetime: "2026-12-15T18:00:00", end_datetime: "2026-12-15T20:00:00", created_at: "2026-12-03T18:00:00" });
  const fresh = makeEvent({ id: 521, start_datetime: "2026-12-15T18:00:00", end_datetime: "2026-12-15T20:00:00", created_at: "2026-12-06T18:00:00" });

  const result = buildAttention({ events: [soon, stale, fresh], now: NOW, semesters: SEMESTERS });
  assert.equal(result.oldDraftsCount, 0);
  assert.deepEqual(
    result.items.map((i) => ({ id: i.event.id, kind: i.kind, days: i.days })),
    [
      { id: 519, kind: "draftSoon", days: 2 },
      { id: 520, kind: "draft", days: 4 },
    ],
  );
});

test("ranks live, draftSoon, registrationSoon, draft, and certificates cleanly", () => {
  const live = makeEvent({ id: 10, status: "published", phase: "live", start_datetime: "2026-12-07T09:00:00", end_datetime: "2026-12-07T12:00:00" });
  const regSoon = makeEvent({
    id: 11,
    status: "published",
    phase: "upcoming",
    is_registration_open: true,
    start_datetime: "2026-12-07T20:00:00",
    end_datetime: "2026-12-07T21:15:00",
  });
  const endedCerts = makeEvent({ id: 12, status: "published", phase: "ended", start_datetime: "2026-12-06T20:00:00", end_datetime: "2026-12-06T22:00:00" });
  const cancelled = makeEvent({ id: 13, status: "cancelled" });

  const result = buildAttention({
    events: [endedCerts, regSoon, live, cancelled],
    now: NOW,
    semesters: SEMESTERS,
    certificateCounts: new Map([[12, 17]]),
  });
  assert.deepEqual(
    result.items.map((i) => ({ id: i.event.id, kind: i.kind, days: i.days, count: i.count })),
    [
      { id: 10, kind: "liveNow", days: 0, count: undefined },
      { id: 11, kind: "registrationSoon", days: 0, count: undefined },
      { id: 12, kind: "certificates", days: 1, count: 17 },
    ],
  );
});

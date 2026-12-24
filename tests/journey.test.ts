import assert from "node:assert/strict";
import { test } from "node:test";

import type { Event } from "../lib/api-types";
import type { EventRequestSummary } from "../lib/pipeline-types";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { FINISHED, byUrgency, isAbandoned, journeyOfEvent, journeyOfRequest, type Reader } from "../lib/journey.ts";

const NOW = Date.parse("2026-12-10T12:00:00");
const LEAD: Reader = { ownsDepartment: (id) => id === 1, ownsTeam: () => false };
const OTHER: Reader = { ownsDepartment: () => false, ownsTeam: () => false };
const DESIGNER: Reader = { ownsDepartment: () => false, ownsTeam: (t) => t === "design" };

const request = (extra: Partial<EventRequestSummary>): EventRequestSummary =>
  ({
    id: "r", stage: "draft", title: "x", department: { id: 1, name: "AI", ar_name: "ذكاء" },
    start_date: "2026-12-20", end_date: "2026-12-21", hold_expires_at: null, undated_reason: null,
    requested_at: "2026-12-08T00:00:00Z", published_at: null, task_states: [], ...extra,
  }) as EventRequestSummary;

const event = (extra: Partial<Event>): Event =>
  ({
    id: 5, name: "x", status: "published", department_id: 1, start_datetime: "2026-12-20T18:00:00", end_datetime: "2026-12-20T20:00:00",
    days: [{ id: "d", date: "2026-12-20", starts_at: "", ends_at: "" }], effective_registration_status: "open", ...extra,
  }) as Event;

test("a held draft is its department's turn, on a clock", () => {
  const j = journeyOfRequest(request({ hold_expires_at: "2026-12-11T09:00:00Z" }), LEAD, NOW)!;
  assert.deepEqual([j.tone, j.say.key, j.action?.key, j.due], ["red", "held", "complete", "2026-12-11T09:00:00Z"]);
  assert.deepEqual(j.dates, ["2026-12-20", "2026-12-21"]);
  assert.equal(journeyOfRequest(request({}), OTHER, NOW)!.action, null);
});

test("a request with teams names who has it, and is the team's turn", () => {
  const states = [
    { team: "design", status: "open", opened_at: "2026-12-09T00:00:00Z", done_at: null, taken_by: { member_id: 3, name: "Sara" } },
    { team: "logistics", status: "done", opened_at: null, done_at: "2026-12-09T00:00:00Z" },
  ] as EventRequestSummary["task_states"];
  const r = request({ stage: "in_review", task_states: states });
  assert.deepEqual(journeyOfRequest(r, LEAD, NOW)!.say, { key: "withPerson", values: { name: "Sara" }, teams: ["design"] });
  assert.equal(journeyOfRequest(r, LEAD, NOW)!.tone, "blue");
  assert.equal(journeyOfRequest(r, DESIGNER, NOW)!.action?.key, "design");
});

test("a published request leaves the talking to its event", () => {
  assert.equal(journeyOfRequest(request({ stage: "published" }), LEAD, NOW), null);
  assert.equal(journeyOfEvent(event({ in_pipeline_request_id: "r", status: "draft" }), LEAD, NOW), null);
});

test("an event moves from applicants to finished", () => {
  const at = (e: Partial<Event>, certificates = 0) => journeyOfEvent(event(e), LEAD, NOW, certificates)!;
  assert.deepEqual([at({}).at, at({}).tone, at({}).action], [1, "blue", null]);
  assert.equal(at({ effective_registration_status: "not_open" }).action?.key, "openRegistration");
  assert.equal(at({ start_datetime: "2026-12-12T18:00:00", end_datetime: "2026-12-12T20:00:00" }).action?.key, "review");
  assert.deepEqual([at({ phase: "live" }).at, at({ phase: "live" }).tone], [2, "green"]);
  const past = { phase: "ended" as const, start_datetime: "2026-12-05T18:00:00", end_datetime: "2026-12-05T20:00:00" };
  assert.equal(at({ ...past, attendance_count: 0 }).say.key, "noAttendance");
  assert.equal(at({ ...past, attendance_count: 40 }, 12).say.key, "certificates");
  assert.equal(at({ ...past, attendance_count: 40 }).at, FINISHED);
  const old = { ...past, start_datetime: "2026-10-01T18:00:00", end_datetime: "2026-10-01T20:00:00" };
  assert.equal(at({ ...old, attendance_count: 40 }, 12).at, FINISHED);
});

test("a draft that lost its days weeks ago is nobody's turn", () => {
  const draft = { stage: "draft" as const, undated_reason: "hold_expired" as const };
  assert.equal(isAbandoned({ ...draft, requested_at: "2026-11-01T00:00:00Z" }, NOW), true);
  assert.equal(isAbandoned({ ...draft, requested_at: "2026-12-08T00:00:00Z" }, NOW), false);
  assert.equal(isAbandoned({ stage: "draft", undated_reason: null, requested_at: "2026-11-01T00:00:00Z" }, NOW), false);
});

test("another department's event never asks for anything", () => {
  const j = journeyOfEvent(event({ effective_registration_status: "not_open" }), OTHER, NOW)!;
  assert.deepEqual([j.action, j.tone], [null, "blue"]);
});

test("what is happening now comes first, then what runs out", () => {
  const live = journeyOfEvent(event({ phase: "live" }), LEAD, NOW)!;
  const held = journeyOfRequest(request({ hold_expires_at: "2026-12-11T09:00:00Z" }), LEAD, NOW)!;
  const ready = journeyOfRequest(request({ stage: "ready" }), LEAD, NOW)!;
  assert.deepEqual([ready, held, live].sort(byUrgency), [live, held, ready]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import { amendConfirmationMissing, initialAmendDraft } from "../lib/pipeline-amend.ts";
import type { EventRequestDetail } from "../lib/pipeline-types";

function makeRequest(overrides: Partial<EventRequestDetail> = {}): EventRequestDetail {
  return {
    id: "req-1",
    department: { id: 1, name: "AI", ar_name: "الذكاء الاصطناعي", color: "#000000", icon: "cpu" },
    stage: "in_review",
    title: "Intro to ML",
    start_date: "2026-07-20",
    end_date: "2026-07-21",
    hold_expires_at: null,
    undated_reason: null,
    requested_at: "2026-07-10T10:00:00Z",
    published_at: null,
    task_states: [],
    forms_left: [],
    poster_url: null,
    daily_start_time: "10:00:00",
    requested_by: { member_id: 1, name: "Leader" },
    submitted_by: { member_id: 1, name: "Leader" },
    returned_by: null,
    published_by: null,
    cancelled_at: null,
    cancelled_by: null,
    details: {
      title: "Intro to ML",
      description: "Requested description",
      event_type: "workshop",
      presenter_name: "Ali",
      presenter_email: "ali@example.com",
      day_modes: { "2026-07-20": "on_site", "2026-07-21": "on_site" },
      daily_start_time: "10:00:00",
      daily_end_time: "12:00:00",
      is_official: true,
      location_scope: "inside",
      audience: "mixed",
      registration: "open",
      expected_accepted: 40,
      help_needed: null,
      department_action_id: 51,
      member_action_id: 76,
    },
    partners: [],
    within_official_hours: true,
    submitted_at: "2026-07-10T10:00:00Z",
    updated_at: "2026-07-10T10:00:00Z",
    event_id: 10,
    event_url: null,
    event: null,
    can_edit: false,
    tasks: [
      {
        team: "logistics",
        status: "open",
        brief: { venue: "التيك فالي (60)", room: "A1" },
        brief_version: 1,
        deliverable: {
          start_date: "2026-07-25",
          end_date: "2026-07-26",
          day_modes: { "2026-07-25": "online", "2026-07-26": "online" },
          daily_start_time: "16:00:00",
          daily_end_time: "18:00:00",
          venue: "Draft Hall",
          room: "999",
          meet_link: "https://meet.google.com/unconfirmed-draft",
          event_type: "bootcamp",
          description: "Unconfirmed Logistics draft description",
        },
        deliverable_missing: [],
        confirmation_changes: [],
        opened_at: "2026-07-10T10:00:00Z",
        done_at: null,
        done_by: null,
        taken_by: null,
        taken_at: null,
        expected_on: null,
        reopened_at: null,
        last_change: null,
        notion_url: null,
        notion_pending: false,
        notion_error: null,
      },
    ],
    missing: [],
    returned_at: null,
    return_count: 0,
    return_notes: null,
    return_due_at: null,
    return_deadline: null,
    penalty: null,
    actions: {
      can_submit: false,
      can_return: false,
      can_resubmit: false,
      complete: [],
      can_publish: false,
      can_edit_event: false,
      can_upload_poster: false,
      can_generate_meet: false,
      can_cancel: false,
      can_delete: false,
      can_amend: false,
      can_edit_submitted: false,
      can_redate: false,
      can_override_lockout: false,
      can_override_bookings: false,
      can_edit_confirmation: false,
      can_reopen_tasks: false,
      can_edit_published: false,
      can_publish_early: false,
      can_upload_template: false,
      can_tick: [],
    },
    history: [],
    now: "2026-07-10T12:00:00Z",
    ...overrides,
  };
}

test("initialAmendDraft ignores Logistics' unconfirmed first draft", () => {
  const draft = initialAmendDraft(makeRequest());
  assert.equal(draft.start_date, "2026-07-20");
  assert.equal(draft.end_date, "2026-07-21");
  assert.deepEqual(draft.day_modes, { "2026-07-20": "on_site", "2026-07-21": "on_site" });
  assert.equal(draft.daily_start_time, "10:00");
  assert.equal(draft.daily_end_time, "12:00");
  assert.equal(draft.description, "Requested description");
  assert.equal(draft.event_type, "workshop");
  assert.equal(draft.venue, "التيك فالي (60)");
  assert.equal(draft.room, "A1");
  assert.equal(draft.meet_link, "");
});

test("initialAmendDraft uses Logistics' deliverable once confirmed or reopened after confirm", () => {
  const reqDone = makeRequest();
  reqDone.tasks[0].status = "done";
  const doneDraft = initialAmendDraft(reqDone);
  assert.equal(doneDraft.start_date, "2026-07-25");
  assert.equal(doneDraft.venue, "Draft Hall");
  assert.equal(doneDraft.meet_link, "https://meet.google.com/unconfirmed-draft");

  const reqReopened = makeRequest();
  reqReopened.tasks[0].status = "open";
  reqReopened.tasks[0].reopened_at = "2026-07-11T09:00:00Z";
  const reopenedDraft = initialAmendDraft(reqReopened);
  assert.equal(reopenedDraft.venue, "Draft Hall");
  assert.equal(reopenedDraft.meet_link, "https://meet.google.com/unconfirmed-draft");
});

test("amendConfirmationMissing requires a Meet link or venue when live or keeping Logistics done", () => {
  const published = makeRequest({ stage: "published" });
  assert.deepEqual(
    amendConfirmationMissing({
      request: published,
      form: {
        start_date: "2026-07-20",
        end_date: "2026-07-20",
        day_modes: { "2026-07-20": "online" },
        venue: "",
        meet_link: "",
      },
      changedFields: new Set(["day_modes"]),
      logisticsAction: "reopen",
    }),
    { venue: false, meet_link: true },
  );

  assert.deepEqual(
    amendConfirmationMissing({
      request: published,
      form: {
        start_date: "2026-07-20",
        end_date: "2026-07-20",
        day_modes: { "2026-07-20": "on_site" },
        venue: "   ",
        meet_link: "",
      },
      changedFields: new Set(["day_modes"]),
      logisticsAction: "notify",
    }),
    { venue: true, meet_link: false },
  );

  // Pre-publish with Logistics being reopened lets Logistics supply the missing link.
  const prePublishDone = makeRequest({ stage: "ready" });
  prePublishDone.tasks[0].status = "done";
  assert.deepEqual(
    amendConfirmationMissing({
      request: prePublishDone,
      form: {
        start_date: "2026-07-20",
        end_date: "2026-07-20",
        day_modes: { "2026-07-20": "online" },
        venue: "",
        meet_link: "",
      },
      changedFields: new Set(["day_modes"]),
      logisticsAction: "reopen",
    }),
    { venue: false, meet_link: false },
  );

  // Pre-publish with Logistics staying done enforces the Meet link.
  assert.deepEqual(
    amendConfirmationMissing({
      request: prePublishDone,
      form: {
        start_date: "2026-07-20",
        end_date: "2026-07-20",
        day_modes: { "2026-07-20": "online" },
        venue: "",
        meet_link: "",
      },
      changedFields: new Set(["day_modes"]),
      logisticsAction: "notify",
    }),
    { venue: false, meet_link: true },
  );
});

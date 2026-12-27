// Malleable pipeline UI preview states (`shoot.mjs`):
//
//   r20  request in `media` with Design & Logistics done and `can_amend: true`
//        (opening the unified amendment sheet from RequestHeader)
//   r21  request after an amendment that moved dates and venue, reopening both
//        Design and Logistics with `reopened_at` and `last_change` diffs
//
// Loads before a-stations.mjs so these IDs override the catch-all request route.
// Sample data only.

import { DEPARTMENTS, EVENTS, at, detail, iso } from "./core.mjs";

const H = 3_600_000;

const SAMPLE_CHANGE = {
  reason: "القاعة انحجزت لفعالية أخرى بالكلية فنقلنا الموعد والقاعة.",
  at: at(-2 * H),
  actor: { member_id: 1, name: "Ibrahim Alotaibi" },
  action: "reopen",
  changes: [
    { field: "start_date", from: iso(14), to: iso(17) },
    { field: "end_date", from: iso(15), to: iso(19) },
    { field: "dates", from: [iso(14), iso(15)], to: [iso(17), iso(19)] },
    { field: "venue", from: "التيك فالي (60)", to: "مسرح شطر الطلاب (180)" },
  ],
};

function buildR20() {
  const d = detail("r2");
  const start = iso(14);
  const end = iso(15);
  const tasks = [
    {
      ...d.tasks.find((t) => t.team === "design"),
      team: "design",
      status: "done",
      done_at: at(-20 * H),
      done_by: { member_id: 2, name: "Sara Alharbi" },
      reopened_at: null,
      last_change: null,
      deliverable: {
        poster_url:
          "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='480' height='600'%3E%3Crect width='480' height='600' fill='%231d4e89'/%3E%3Ctext x='240' y='300' font-family='sans-serif' font-size='28' fill='%23fff' text-anchor='middle'%3EGDG Qassim Poster%3C/text%3E%3C/svg%3E",
      },
      deliverable_missing: [],
    },
    {
      ...d.tasks.find((t) => t.team === "logistics"),
      team: "logistics",
      status: "done",
      done_at: at(-18 * H),
      done_by: { member_id: 3, name: "Fahad Almutairi" },
      reopened_at: null,
      last_change: null,
      deliverable: {
        start_date: start,
        end_date: end,
        dates: [start, end],
        day_modes: { [start]: "on_site", [end]: "on_site" },
        daily_start_time: "18:00:00",
        daily_end_time: "20:00:00",
        venue: "التيك فالي (60)",
        room: "قاعة 3",
        meet_link: null,
        meet_event_id: null,
        event_type: "workshop",
        description: "ورشة عملية في بناء واجهات Next.js مع التصميم المحلي.",
        change_reason: null,
      },
      deliverable_missing: [],
      confirmation_changes: [],
    },
    {
      team: "media",
      status: "open",
      brief: null,
      brief_version: null,
      deliverable: null,
      deliverable_missing: [],
      confirmation_changes: [],
      opened_at: at(-18 * H),
      done_at: null,
      done_by: null,
      reopened_at: null,
      last_change: null,
      notion_url: null,
      notion_pending: false,
      notion_error: null,
    },
  ];
  return {
    ...d,
    id: "r20",
    department: DEPARTMENTS.web,
    stage: "media",
    title: "ورشة بناء واجهات Next.js",
    start_date: start,
    end_date: end,
    dates: [start, end],
    details: {
      ...d.details,
      title: "ورشة بناء واجهات Next.js",
      description: "ورشة عملية في بناء واجهات Next.js مع التصميم المحلي.",
      event_type: "workshop",
      day_modes: { [start]: "on_site", [end]: "on_site" },
      daily_start_time: "18:00:00",
      daily_end_time: "20:00:00",
    },
    can_edit: false,
    tasks,
    task_states: tasks.map((t) => ({ team: t.team, status: t.status, opened_at: t.opened_at, done_at: t.done_at })),
    actions: {
      ...d.actions,
      can_submit: false,
      can_return: false,
      can_resubmit: false,
      complete: ["media"],
      can_publish: true,
      can_edit_event: true,
      can_upload_poster: true,
      can_generate_meet: true,
      can_cancel: true,
      can_delete: false,
      can_amend: true,
      can_edit_submitted: true,
      can_redate: true,
      can_override_lockout: true,
      can_override_bookings: true,
      can_edit_confirmation: true,
      can_reopen_tasks: true,
      can_edit_published: true,
      can_publish_early: true,
    },
  };
}

function buildR21(as) {
  const base = buildR20();
  const start = iso(17);
  const end = iso(18);
  const onDesign = !as || as === "super" || as === "design";
  const onLogistics = !as || as === "super" || as === "logistics";
  const tasks = [
    {
      ...base.tasks[0],
      status: "open",
      reopened_at: at(-2 * H),
      last_change: SAMPLE_CHANGE,
    },
    {
      ...base.tasks[1],
      status: "open",
      reopened_at: at(-2 * H),
      last_change: SAMPLE_CHANGE,
      deliverable: {
        ...base.tasks[1].deliverable,
        start_date: start,
        end_date: end,
        dates: [start, end],
        day_modes: { [start]: "on_site", [end]: "on_site" },
        venue: "مسرح شطر الطلاب (180)",
      },
    },
    {
      ...base.tasks[2],
      // Media waits for the poster and the place.
      status: "brief",
      last_change: { ...SAMPLE_CHANGE, action: "notify" },
    },
  ];
  return {
    ...base,
    id: "r21",
    stage: "in_review",
    start_date: start,
    end_date: end,
    dates: [start, end],
    details: {
      ...base.details,
      day_modes: { [start]: "on_site", [end]: "on_site" },
    },
    tasks,
    task_states: tasks.map((t) => ({ team: t.team, status: t.status, opened_at: t.opened_at, done_at: t.done_at })),
    actions: {
      ...base.actions,
      complete: [
        ...(onDesign ? ["design"] : []),
        ...(onLogistics ? ["logistics"] : []),
      ],
      can_upload_poster: onDesign,
      can_amend: !as || as === "super",
    },
  };
}

export default [
  { path: /^\/pipeline\/requests\/r20$/, body: () => buildR20() },
  { path: /^\/pipeline\/requests\/r21$/, body: ({ as }) => buildR21(as) },
  {
    path: /^\/events\/209$/,
    body: () => {
      const base = EVENTS.find((e) => e.id === 209) ?? EVENTS[0];
      return { ...base, pipeline_request_id: "r20" };
    },
  },
];

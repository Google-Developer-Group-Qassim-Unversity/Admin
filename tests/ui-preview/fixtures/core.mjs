// Shared preview fixtures: who is signed in, the pipeline, events, and the
// dashboard's numbers. Sample data only. Dates are relative to today so the
// pipeline's clocks and the calendar always look current.
//
// Add an area's fixtures in its own file (fixtures/<area>.mjs) rather than
// here, so parallel work does not collide.

const DAY = 86_400_000;
const now = new Date();
const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
export const iso = (days) => new Date(today.getTime() + days * DAY).toISOString().slice(0, 10);
export const at = (ms) => new Date(Date.now() + ms).toISOString();
const H = 3_600_000;

export const DEPARTMENTS = {
  mobile: { id: 11, name: "Mobile Development", ar_name: "تطوير التطبيقات", color: "#34A853", icon: "smartphone" },
  ai: { id: 12, name: "Artificial Intelligence", ar_name: "الذكاء الاصطناعي", color: "#4285F4", icon: "brain" },
  cyber: { id: 13, name: "Cybersecurity", ar_name: "الأمن السيبراني", color: "#EA4335", icon: "shield" },
  web: { id: 14, name: "Web Development", ar_name: "تطوير الويب", color: "#FBBC04", icon: "globe" },
  design: { id: 21, name: "Design", ar_name: "التصميم", color: "#A142F4", icon: "palette" },
  logistics: { id: 22, name: "Logistics", ar_name: "اللوجستيات", color: "#F29900", icon: "truck" },
  media: { id: 23, name: "Media", ar_name: "الإعلام", color: "#12B5CB", icon: "megaphone" },
};

export const ALL_PERMS = [
  "admin.access", "events.view", "members.view", "club_structure.view", "events.create", "events.create_direct", "events.edit", "events.media_upload", "events.delete",
  "attendance.take", "attendance.backfill", "attendance.feedback_view", "forms.manage", "submissions.review", "submissions.recommend", "emails.event",
  "emails.direct", "emails.blast", "emails.logs", "certificates.manual", "magazines.manage", "projects.review", "projects.review_all", "projects.hide", "projects.intake", "projects.feature", "projects.delete", "points.catalogue", "points.custom", "points.request", "points.request_review",
  "members.create", "members.edit", "club_structure.manage", "permissions.manage", "semesters.manage",
  "pipeline.request", "pipeline.bans", "pipeline.answer_exceptions", "pipeline.design", "pipeline.logistics", "pipeline.media", "pipeline.delete_any",
  "kpi.view", "kpi.targets", "cache.reset", "forms.admin", "settings.template_form", "settings.expiry_reminder", "settings.project_gallery",
];

const access = {
  member_id: 1,
  is_staff: true,
  is_super_admin: true,
  semester: { id: "0192f0aa-0000-7000-8000-000000000001", name: "الفصل الأول 1448", hijri_code: 14481 },
  departments: [{ id: 11, name: "Mobile Development", ar_name: "تطوير التطبيقات", roles: ["leader"], permissions: ALL_PERMS }],
  permissions: ALL_PERMS,
};

export const RULES = { lockout_days: 4, max_booking_days: 4, hold_hours: 24, hold_warning_hours: 6, return_window_days: 2, fix_hours: 12 };

const pipelineMe = {
  rules: RULES,
  member_id: 1,
  name: "Ibrahim",
  is_super_admin: true,
  has_access: true,
  // A super admin acts for every department; the roster (access/me) says Mobile is their own.
  departments: Object.entries(DEPARTMENTS).map(([key, d]) => ({
    ...d,
    is_officer: key === "mobile",
    teams: ["design", "logistics", "media"].includes(key) ? [key] : [],
  })),
  teams: [
    { team: "design", department: DEPARTMENTS.design },
    { team: "logistics", department: DEPARTMENTS.logistics },
    { team: "media", department: DEPARTMENTS.media },
  ],
};

/** Late bookings: one waiting, one answered. Logistics and a super admin answer; the department only reads. */
const EXCEPTIONS = (as) => {
  const answers = !["design", "media", "dept"].includes(as);
  const base = { reason: "المتحدث ما يقدر إلا هذا اليوم، والقاعة فاضية حسب كلام اللوجستيات", requested_by: { member_id: 9, name: "Noura Alsaleh" } };
  return [
    { ...base, id: "x1", department: DEPARTMENTS.ai, start_date: iso(2), end_date: iso(2), dates: [iso(2)], status: "pending", requested_at: at(-5 * H), answered_by: null, answered_at: null, answer: null, request_id: null, can_answer: answers, can_withdraw: as === "dept" },
  ];
};

/** Every day from `start` to `end`. */
export const run = (start, end = start) => {
  const days = [];
  for (let at = Date.parse(start); at <= Date.parse(end); at += DAY) days.push(new Date(at).toISOString().slice(0, 10));
  return days;
};
/** One mode per day: the first in the hall, the rest online. */
const modesOf = (days) => (days ? Object.fromEntries(days.map((day, i) => [day, i ? "online" : "on_site"])) : null);

function summary(id, dept, stage, title, start, end, extra = {}) {
  return {
    id,
    department: DEPARTMENTS[dept],
    stage,
    title,
    start_date: start,
    end_date: end,
    dates: start ? run(start, end) : null,
    hold_expires_at: null,
    undated_reason: null,
    requested_at: at(-3 * DAY),
    ...extra,
  };
}

export const REQUESTS = [
  summary("r1", "mobile", "draft", "مقدمة في Flutter", iso(10), iso(11), { hold_expires_at: at(14 * H + 32 * 60_000) }),
  summary("r7", "mobile", "in_review", "واجهات Material 3 عمليًا", iso(17), iso(17)),
  summary("r6", "mobile", "published", "مسابقة البرمجة التنافسية", iso(6), iso(6)),
  summary("r3", "ai", "returned", "هاكاثون القصيم للذكاء الاصطناعي", iso(18), iso(20), { dates: [iso(18), iso(20)] }),
  summary("r2", "cyber", "in_review", "ورشة أمن الشبكات اللاسلكية", iso(12), iso(12)),
  summary("r4", "web", "media", "لقاء مطوري الويب", iso(13), iso(13)),
  summary("r5", "ai", "ready", "معسكر تحليل البيانات", iso(23), iso(27), { dates: [iso(23), iso(25), iso(27)] }),
  summary("r8", "web", "in_review", "أساسيات React للمبتدئين", iso(21), iso(21), { requested_at: at(-2 * DAY) }),
  summary("r9", "cyber", "published", "تحدي التقاط العلم CTF", iso(-9), iso(-8), { published_at: at(-14 * DAY) }),
  summary("r10", "ai", "cancelled", "لقاء مجتمع البيانات", iso(15), iso(15)),
];
// Cancelled requests hold no dates and stay out of the list until deleted.
const CANCELLED = [summary("r8", "web", "cancelled", "ورشة React Native", null, null)];
export const byId = Object.fromEntries([...REQUESTS, ...CANCELLED].map((r) => [r.id, r]));

// Design's card on the team's Notion board, once the request reached Design.
const NOTION_URL = "https://www.notion.so/Flutter-workshop-266b70e9ca448103bfb3dd7eab68f43e";

export const TASKS = {
  r1: [
    { team: "design", status: "brief" },
    { team: "logistics", status: "brief" },
  ],
  r7: [
    { team: "design", status: "done", done_by: { member_id: 5, name: "Reem Alharbi" }, notion_url: NOTION_URL },
    { team: "logistics", status: "open" },
  ],
  r6: [
    { team: "design", status: "done" },
    { team: "logistics", status: "done" },
    { team: "media", status: "done" },
  ],
  r3: [
    { team: "design", status: "returned", notion_url: NOTION_URL },
    { team: "logistics", status: "done" },
  ],
  r2: [
    { team: "design", status: "open", notion_url: NOTION_URL, taken_by: { member_id: 5, name: "Reem Alharbi" }, taken_at: at(-DAY), expected_on: iso(2) },
    { team: "logistics", status: "done" },
  ],
  r4: [
    { team: "design", status: "done" },
    { team: "logistics", status: "done" },
    { team: "media", status: "open", deliverable: { platforms: ["x", "instagram", "other"], other_platform: "", links: { x: "https://x.com/gdgqassim/status/1846" } }, deliverable_missing: ["share.whatsapp_telegram", "share.other_platform"] },
  ],
  r5: [
    { team: "design", status: "done" },
    { team: "logistics", status: "done" },
    { team: "media", status: "done", deliverable: { platforms: ["x", "instagram", "tiktok", "other"], other_platform: "لينكدإن", links: { x: "https://x.com/gdgqassim/status/1846", instagram: "https://www.instagram.com/p/DAx7kQ2" } } },
  ],
  r8: [
    { team: "design", status: "open" },
    { team: "logistics", status: "open" },
  ],
  r9: [
    { team: "design", status: "done" },
    { team: "logistics", status: "done" },
    { team: "media", status: "done" },
  ],
  r10: [
    { team: "design", status: "brief" },
    { team: "logistics", status: "brief" },
  ],
};

// How long each team has had its part, so rows can say "arrived 5 hours ago".
const OPENED = { r2: 26 * H, r7: 5 * H, r4: 2 * H, r3: 30 * H, r8: 50 * H };
for (const r of REQUESTS) {
  r.published_at ??= r.stage === "published" ? at(-DAY) : null;
  r.forms_left = r.stage === "draft" ? ["event", "logistics"] : [];
  r.task_states = (TASKS[r.id] ?? []).map((t, i) => ({
    team: t.team,
    status: t.status,
    taken_by: t.taken_by ?? null,
    expected_on: t.expected_on ?? null,
    opened_at: t.status === "brief" ? null : at(-(OPENED[r.id] ?? DAY) - i * 60_000),
    done_at: t.status === "done" ? at(-(5 + i * 20) * H) : null,
  }));
}

// A stand-in poster: a flat-coloured square with the title area, as a data URI.
const POSTER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="#2b4a7e"/><rect x="60" y="60" width="480" height="300" fill="#f8f3ea"/><rect x="60" y="400" width="300" height="40" fill="#d39a1c"/><rect x="60" y="460" width="220" height="24" fill="#f8f3ea"/></svg>');

function confirmation(s) {
  return {
    start_date: s.start_date,
    end_date: s.end_date,
    dates: s.dates,
    day_modes: modesOf(s.dates),
    daily_start_time: "18:00:00",
    daily_end_time: "20:00:00",
    venue: "التيك فالي (60)",
    room: "قاعة 2",
    meet_link: s.end_date && s.end_date !== s.start_date ? "https://meet.google.com/abc-defg-hij" : null,
    meet_event_id: null,
    event_type: "workshop",
    description: "وصف الفعالية.",
    change_reason: null,
  };
}

const HISTORY = (s) => [
  { action: "booked", at: at(-4 * DAY), actor: { member_id: 1, name: "Ibrahim" }, details: { start_date: s.start_date, end_date: s.end_date, dates: s.dates } },
  { action: "submitted", at: at(-2 * DAY), actor: { member_id: 1, name: "Ibrahim" }, details: null },
  { action: "brief_edited", at: at(-40 * H), actor: { member_id: 1, name: "Ibrahim" }, details: { team: "design", after_submit: true } },
  { action: "returned", at: at(-30 * H), actor: { member_id: 5, name: "Reem Alharbi" }, details: { notes: "أضيفوا أسماء المتحدثين." } },
  { action: "resubmitted", at: at(-26 * H), actor: { member_id: 1, name: "Ibrahim" }, details: { late_days: 0 } },
  { action: "poster_uploaded", at: at(-20 * H), actor: { member_id: 5, name: "Reem Alharbi" }, details: { replaced: false } },
  { action: "task_done", at: at(-19 * H), actor: { member_id: 5, name: "Reem Alharbi" }, details: { team: "design" } },
  { action: "hold_expired", at: at(-10 * H), actor: null, details: null },
  { action: "details_edited", at: at(-2 * H), actor: { member_id: 1, name: "Ibrahim" }, details: { event: { meeting_url_visibility: ["public", "accepted"] } } },
];

// The request's own event (GDG-56): a draft from submit, published with the request.
function requestEvent(s, tasks) {
  if (["draft", "cancelled"].includes(s.stage) || !s.start_date) return null;
  const design = tasks.find((t) => t.team === "design");
  const c = confirmation(s);
  const online = s.end_date && s.end_date !== s.start_date;
  const eventId = s.stage === "published" ? 214 : s.id === "r5" ? 220 : 300 + Number(s.id.slice(1));
  return {
    id: eventId,
    status: s.stage === "published" ? "published" : "draft",
    name: s.title,
    description: "وصف الفعالية.",
    location_type: "on-site",
    location: `${c.venue} · ${c.room}`,
    start_datetime: `${s.start_date}T18:00:00`,
    end_datetime: `${s.end_date ?? s.start_date}T20:00:00`,
    days: s.dates.map((date) => ({ id: `day-${date}`, date, starts_at: `${date}T18:00:00`, ends_at: `${date}T20:00:00` })),
    image_url: design?.status === "done" ? POSTER : null,
    meeting_url: online ? c.meet_link : null,
    public_url: `https://gdg-q.com/events/${eventId}`,
    is_official: true,
    level: s.id === "r5" ? "intermediate" : "beginner",
    meeting_url_visibility: "accepted",
    takes_registrations: true,
  };
}

export function detail(id) {
  const s = byId[id] ?? REQUESTS[0];
  const draft = s.stage === "draft";
  const ev = requestEvent(s, TASKS[id] ?? []);
  return {
    ...s,
    requested_by: { member_id: 1, name: "Ibrahim" },
    submitted_by: draft ? null : { member_id: 1, name: "Ibrahim" },
    returned_by: s.stage === "returned" ? { member_id: 5, name: "Reem Alharbi" } : null,
    published_at: s.stage === "published" ? at(-DAY) : null,
    published_by: s.stage === "published" ? { member_id: 9, name: "Abdullah" } : null,
    cancelled_at: s.stage === "cancelled" ? at(-3 * H) : null,
    cancelled_by: s.stage === "cancelled" ? { member_id: 1, name: "Ibrahim" } : null,
    history: draft ? [{ action: "booked", at: at(-3 * DAY), actor: { member_id: 1, name: "Ibrahim" }, details: { start_date: s.start_date, end_date: s.end_date, dates: s.dates } }] : HISTORY(s),
    details: {
      title: s.title,
      description: draft ? "ورشة عملية نبني فيها أول تطبيق Flutter من الصفر." : "وصف الفعالية.",
      event_type: "workshop",
      presenter_name: "نورة العتيبي",
      presenter_email: draft ? null : "noura@example.com",
      day_modes: modesOf(s.dates),
      daily_start_time: "18:00",
      daily_end_time: "20:00",
      is_official: true,
      location_scope: "inside",
      audience: "mixed",
      registration: "acceptance",
      expected_accepted: 60,
      help_needed: null,
    },
    partners: [],
    within_official_hours: false,
    submitted_at: draft ? null : at(-2 * DAY),
    updated_at: at(-H),
    event_id: ev?.id ?? null,
    event_url: ev?.public_url ?? null,
    event: ev,
    can_edit: draft || s.stage === "returned",
    tasks: (TASKS[id] ?? []).map((t) => ({
      brief: t.team === "design" ? { design_type: "poster", size: "square", file_type: "png", content_status: "final", content: "ورشة Flutter", idea: "ألوان التطبيق، ونفس روح شعار GDG." } : t.team === "logistics" ? { venue: draft ? null : "التيك فالي (60)", services: ["organizing", "volunteers"], venue_needs: ["devices", "internet"], buses_needed: false } : null,
      brief_version: 1,
      taken_by: t.taken_by ?? null,
    expected_on: t.expected_on ?? null,
    opened_at: t.status === "brief" ? null : at(-DAY),
      done_at: t.status === "done" ? at(-5 * H) : null,
      done_by: t.done_by ?? (t.status === "done" ? { member_id: 7, name: "Sara" } : null),
      deliverable: t.status === "brief" ? null : t.team === "design" ? (t.status === "done" ? { poster_url: POSTER } : null) : t.team === "logistics" ? confirmation(s) : null,
      deliverable_missing: t.team === "design" && t.status !== "done" ? ["poster.poster_url"] : [],
      confirmation_changes: [],
      ...t,
    })),
    missing: draft ? ["details.presenter_email", "logistics.venue"] : [],
    // Design's form is filled in, so the page can say so while the other two aren't.
    forms_left: draft ? ["event", "logistics"] : [],
    returned_at: s.stage === "returned" ? at(-6 * H) : null,
    return_count: s.stage === "returned" ? 1 : 0,
    return_notes: s.stage === "returned" ? "المحتوى ناقص: أضيفوا أسماء الحكّام وجدول الأيام الثلاثة." : null,
    return_due_at: s.stage === "returned" ? at(6 * H + 10 * 60_000) : null,
    return_deadline: s.stage === "in_review" ? at(2 * DAY) : null,
    penalty: null,
    actions: {
      can_submit: false,
      can_return: id === "r2",
      can_resubmit: s.stage === "returned",
      complete: id === "r2" ? ["design"] : id === "r7" ? ["logistics"] : id === "r4" ? ["media"] : [],
      can_publish: s.stage === "ready",
      can_edit_event: !["draft", "published", "cancelled"].includes(s.stage),
      can_upload_poster: id === "r2",
      can_generate_meet: false,
      can_cancel: !["published", "cancelled"].includes(s.stage),
      can_delete: s.stage === "cancelled",
    },
    now: new Date().toISOString(),
  };
}

function calendar({ from, to }) {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  const days = [];
  const bookings = {};
  for (const r of REQUESTS) {
    for (const day of r.dates ?? []) bookings[day] = r;
  }
  // Days Logistics closed in blocks: one reason and one closer per block.
  const midterms = { block_id: "b1", reason: "اختبارات منتصف الفصل", blocked_by: { member_id: 12, name: "Lama Alotaibi" } };
  const holiday = { block_id: "b2", reason: "إجازة رسمية", blocked_by: { member_id: 13, name: "Saad Alqahtani" } };
  const banned = { [iso(8)]: midterms, [iso(9)]: midterms, [iso(15)]: midterms, [iso(16)]: holiday };
  // Closed after an event was already on it: the event stays, and shows first.
  const kept = REQUESTS.find((r) => r.stage === "published" && r.start_date)?.start_date;
  if (kept) banned[kept] = holiday;
  for (let d = start; d <= end; d = new Date(d.getTime() + DAY)) {
    const date = d.toISOString().slice(0, 10);
    const r = bookings[date];
    let status = date < iso(4) ? "locked" : "open";
    if (banned[date]) status = "banned";
    else if (r) status = r.stage === "published" ? "published" : r.stage === "draft" ? "held" : "booked";
    days.push({
      date,
      status,
      reason: banned[date]?.reason ?? null,
      block_id: banned[date]?.block_id ?? null,
      blocked_by: banned[date]?.blocked_by ?? null,
      blocked_at: banned[date] ? at(-2 * DAY) : null,
      requests: r ? [{ id: r.id, department: r.department, title: r.title, stage: r.stage }] : [],
    });
  }
  return { today: iso(0), first_bookable_date: iso(4), days };
}

export const inbox = [
  { request: byId.r2, team: "design", status: "open", opened_at: at(-DAY) },
  { request: byId.r7, team: "logistics", status: "open", opened_at: at(-5 * H) },
  { request: byId.r4, team: "media", status: "open", opened_at: at(-2 * H) },
];

const notification = (id, kind, req, ago, read) => ({
  id,
  kind,
  department: byId[req].department,
  request: { id: req, title: byId[req].title, stage: byId[req].stage },
  payload: null,
  created_at: at(-ago),
  read,
});
export const notifications = [
  notification("n1", "request_received", "r2", DAY, false),
  notification("n2", "task_done", "r7", 3 * H, false),
  notification("n3", "returned", "r3", 6 * H, false),
  notification("n4", "ready_to_publish", "r5", 26 * H, true),
  notification("n5", "media_received", "r4", 30 * H, true),
];

const dt = (days, hour) => `${iso(days)}T${String(hour).padStart(2, "0")}:00:00`;
// One day every 24 hours from the start, as Backend fills them, unless the event says which days it skips.
const withDays = (event) => {
  const start = Date.parse(`${event.start_datetime}Z`);
  const end = Date.parse(`${event.end_datetime}Z`);
  const count = Math.floor((end - start) / DAY) + 1;
  const wall = (ms) => new Date(ms).toISOString().slice(0, 19);
  const days = Array.from({ length: count }, (_, i) => ({
    id: `day-${event.id}-${i + 1}`,
    date: wall(start + i * DAY).slice(0, 10),
    starts_at: wall(start + i * DAY),
    ends_at: wall(end - (count - 1 - i) * DAY),
  }));
  const { off = [], ...rest } = event;
  return { ...rest, days: days.filter((d) => !off.includes(d.date)) };
};
export const EVENTS = [
  // r5's draft event, held by the events pipeline until it is published (GDG-56).
  { id: 220, name: "معسكر تحليل البيانات", description: "وصف الفعالية.", location_type: "on-site", location: "التيك فالي (60) · قاعة 2", start_datetime: dt(23, 18), end_datetime: dt(27, 20), status: "draft", phase: "upcoming", form_type: "registration", registration_status: "not_open", effective_registration_status: "not_open", is_registration_open: false, image_url: null, meeting_url: "https://meet.google.com/abc-defg-hij", meeting_url_visibility: "accepted", level: "intermediate", is_official: true, created_at: at(-2 * DAY), published_at: null, department_id: 12, department_name: "Artificial Intelligence", department_ar_name: "الذكاء الاصطناعي", attendance_count: 0, in_pipeline_request_id: "r5", off: [iso(24), iso(26)] },
  { id: 209, name: "ورشة Git و GitHub", description: "أساسيات التحكم بالإصدارات.", location_type: "on-site", location: "التيك فالي", start_datetime: dt(-1, 18), end_datetime: dt(1, 20), status: "published", phase: "live", form_type: "registration", registration_status: "closed", effective_registration_status: "closed", is_registration_open: false, image_url: "http://posters.test/tall.jpg", meeting_url: null, is_official: true, created_at: at(-20 * DAY), published_at: at(-14 * DAY), department_id: 14, department_name: "Web Development", department_ar_name: "تطوير الويب", attendance_count: 86 },
  { id: 211, name: "مقدمة في الحوسبة السحابية", description: null, location_type: "online", location: "Google Meet", start_datetime: dt(3, 19), end_datetime: dt(3, 21), status: "published", phase: "upcoming", form_type: "google", registration_status: "open", effective_registration_status: "open", is_registration_open: true, image_url: null, meeting_url: null, is_official: true, created_at: at(-9 * DAY), published_at: at(-5 * DAY), department_id: 12, department_name: "Artificial Intelligence", department_ar_name: "الذكاء الاصطناعي", attendance_count: 0 },
  { id: 212, name: "أساسيات اختبار الاختراق", description: null, location_type: "on-site", location: "معمل الأمن السيبراني", start_datetime: dt(6, 17), end_datetime: dt(6, 19), status: "published", phase: "upcoming", form_type: "registration", registration_status: "not_open", effective_registration_status: "not_open", is_registration_open: false, image_url: "http://posters.test/square.jpg", meeting_url: null, is_official: false, created_at: at(-7 * DAY), published_at: at(-4 * DAY), department_id: 13, department_name: "Cybersecurity", department_ar_name: "الأمن السيبراني", attendance_count: 0 },
  { id: 214, name: "مسابقة البرمجة التنافسية", description: null, location_type: "on-site", location: "مسرح شطر الطلاب", start_datetime: dt(6, 16), end_datetime: dt(6, 21), status: "draft", phase: "upcoming", form_type: "registration", registration_status: "not_open", effective_registration_status: "not_open", is_registration_open: false, image_url: null, meeting_url: null, is_official: true, created_at: at(-DAY), department_id: 11, department_name: "Mobile Development", department_ar_name: "تطوير التطبيقات", attendance_count: 0 },
  { id: 201, name: "ملتقى المبتدئين", description: null, location_type: "on-site", location: "بيت الثقافة", start_datetime: dt(-4, 18), end_datetime: dt(-3, 20), status: "published", phase: "ended", form_type: "none", registration_status: "not_open", effective_registration_status: "none", is_registration_open: false, image_url: "http://posters.test/wide.jpg", meeting_url: null, is_official: true, created_at: at(-30 * DAY), published_at: at(-25 * DAY), department_id: 11, department_name: "Mobile Development", department_ar_name: "تطوير التطبيقات", attendance_count: 112 },
  // A past manual draft: tucked into the AttentionList collapsed footer link.
  { id: 195, name: "ورشة التصميم القديمة", description: null, location_type: "online", location: "Google Meet", start_datetime: dt(-25, 18), end_datetime: dt(-25, 20), status: "draft", phase: "ended", form_type: "none", registration_status: "not_open", effective_registration_status: "none", is_registration_open: false, image_url: null, meeting_url: null, is_official: true, created_at: at(-30 * DAY), published_at: null, department_id: 14, department_name: "Web Development", department_ar_name: "تطوير الويب", attendance_count: 0 },
  { id: 198, name: "دورة بايثون", description: null, location_type: "online", location: "Google Meet", start_datetime: dt(-12, 18), end_datetime: dt(-2, 20), status: "cancelled", phase: "ended", form_type: "registration", registration_status: "closed", effective_registration_status: "closed", is_registration_open: false, image_url: null, meeting_url: null, is_official: true, created_at: at(-40 * DAY), cancelled_at: at(-5 * DAY), department_id: 12, department_name: "Artificial Intelligence", department_ar_name: "الذكاء الاصطناعي", attendance_count: 48 },
].map(withDays);

export default [
  { path: /^\/access\/me$/, body: access },
  { path: /^\/access\/events\/\d+$/, body: ({ match }) => ({ event_id: Number(match[0].split("/").pop()), permissions: ALL_PERMS }) },
  { path: /^\/pipeline\/me$/, body: pipelineMe },
  { path: /^\/pipeline\/exceptions$/, body: ({ as }) => EXCEPTIONS(as) },
  { path: /^\/pipeline\/calendar$/, body: ({ query }) => calendar(query) },
  // A super admin sees every department's requests.
  { path: /^\/pipeline\/requests$/, body: ({ query }) => {
    // "past" is what was published or cancelled; cancelled requests show nowhere else.
    const items =
      query.stage === "cancelled" ? CANCELLED
      : query.state === "past" ? [...REQUESTS.filter((r) => r.stage === "published"), ...CANCELLED]
      : REQUESTS;
    return { items, total: items.length, page: 1, page_size: 20, total_pages: 1 };
  } },
  { path: /^\/pipeline\/requests\/[\w-]+$/, body: ({ pathname }) => detail(pathname.split("/").pop()) },
  { path: /^\/pipeline\/inbox$/, body: inbox },
  { path: /^\/pipeline\/notifications$/, body: { items: notifications, total: 5, unread: 3, page: 1, page_size: 20, total_pages: 1 } },
  { path: /^\/events$/, body: EVENTS },
  { path: /^\/events\/paginated$/, body: { items: EVENTS, total: EVENTS.length, page: 1, page_size: 12, total_pages: 1 } },
  { path: /^\/events\/\d+$/, body: ({ pathname }) => EVENTS.find((e) => String(e.id) === pathname.split("/").pop()) ?? EVENTS[0] },
  { path: /^\/emails\/stats\/dashboard$/, body: { addresses: {}, by_type: { acceptance: 210, certificate: 132 }, total_24h: 342 } },
  { path: /^\/members\/stats$/, body: { total: 1284, authenticated: 1102, manual: 182, male: 640, female: 644 } },
];

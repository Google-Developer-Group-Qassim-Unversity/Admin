// Points and event-email preview fixtures (the Mail page's are in mail.mjs). Sample data only.
//
// Named a-engage so it sorts before core.mjs.

import { EVENTS, at, iso } from "./core.mjs";

const DAY = 86_400_000;
const dt = (days, hour) => `${iso(days)}T${String(hour).padStart(2, "0")}:00:00`;

const DEPARTMENTS = [
  { id: 11, name: "Mobile Development", ar_name: "تطوير التطبيقات", type: "practical" },
  { id: 12, name: "Artificial Intelligence", ar_name: "الذكاء الاصطناعي", type: "practical" },
  { id: 13, name: "Cybersecurity", ar_name: "الأمن السيبراني", type: "practical" },
  { id: 14, name: "Web Development", ar_name: "تطوير الويب", type: "practical" },
  { id: 21, name: "Design", ar_name: "التصميم", type: "administrative" },
  { id: 22, name: "Logistics", ar_name: "اللوجستيات", type: "administrative" },
  { id: 23, name: "Media", ar_name: "الإعلام", type: "administrative" },
  { id: 15, name: "Robotics", ar_name: "الروبوتات", type: "practical" },
  { id: 24, name: "Organising and Meetings", ar_name: "التنظيم والاجتماعات", type: "administrative" },
];

const MEMBERS = [
  ["نورة العتيبي", "441100231"],
  ["عبدالله الحربي", "441200118"],
  ["ريم السبيعي", "442100552"],
  ["فهد المطيري", "443100907"],
  ["سارة القحطاني", "442200340"],
  ["محمد الدوسري", "441300771"],
].map(([name, uni], i) => ({
  id: 100 + i,
  name,
  email: `member${i + 1}@qu.edu.sa`,
  phone_number: "05xxxxxxxx",
  uni_id: uni,
  gender: i % 2 ? "male" : "female",
  uni_level: 5,
  uni_college: "الحاسب",
  is_authenticated: 1,
}));

const action = (id, action_name, ar_action_name, action_type, points, usage_count, order, is_hidden = false) => ({
  id,
  action_name,
  ar_action_name,
  action_type,
  points,
  usage_count,
  order,
  is_hidden,
  action_description: "",
});
const ACTIONS = [
  action(1, "Hosting a workshop", "تقديم ورشة عمل", "department", 20, 42, 1),
  action(2, "Organizing an event", "تنظيم فعالية", "department", 15, 31, 2),
  action(3, "Attending an event", "حضور فعالية", "member", 2, 812, 3),
  action(4, "Presenting a session", "تقديم جلسة", "member", 10, 64, 4),
  action(5, "Volunteering", "التطوع", "member", 5, 120, 5),
  action(6, "Best department of the month", "أفضل قسم في الشهر", "bonus", 25, 6, 6, true),
  action(7, "Late design delivery", "تأخير تسليم التصميم", "bonus", -5, 3, 7, true),
  action(8, "Workshop + attendance", "ورشة مع حضور", "composite", 22, 18, 8),
  // The values list's most used reasons, as production has them.
  action(9, "Publishing educational content", "نشر محتوى تعليمي", "department", 10, 51, 9),
  action(10, "Organising an internal competition", "تنظيم مسابقة داخلية", "department", 15, 49, 10),
  action(11, "Organising a Telegram competition", "تنظيم مسابقة تليجرام", "department", 10, 16, 11),
  action(12, "Organising a partnership or sponsorship", "تنظيم شراكة او رعاية", "department", 15, 11, 12),
  action(13, "Working with an outside society", "تعاون مع جمعية خارجية", "department", 30, 4, 13),
  action(14, "First place", "المركز الاول", "member", 6, 9, 14),
  action(15, "Second place", "المركز الثاني", "member", 5, 9, 15),
  action(16, "Third place", "المركز الثالث", "member", 4, 8, 16),
];

/** Bonuses the Points log lists: titles, reasons and amounts like production's. */
const grant = (id, recipient_type, points, source_action_id, ids, label = null) => ({
  id,
  recipient_type,
  points,
  source_action_id,
  label_en: label ?? ACTIONS.find((a) => a.id === source_action_id)?.action_name ?? null,
  label_ar: label ?? ACTIONS.find((a) => a.id === source_action_id)?.ar_action_name ?? null,
  member_ids: recipient_type === "member" ? ids : [],
  department_ids: recipient_type === "department" ? ids : [],
  created_at: at(-2 * DAY),
});
const bonus = (id, title, givenDays, loggedDays, grants, extra = {}) => ({
  id,
  title,
  event_id: null,
  semester_id: "sem-475",
  given_at: dt(givenDays, 10),
  is_public: true,
  created_by: 1,
  created_at: at(loggedDays * DAY),
  updated_at: at(loggedDays * DAY),
  grants,
  grant_count: grants.length,
  member_count: new Set(grants.flatMap((g) => g.member_ids)).size,
  department_count: new Set(grants.flatMap((g) => g.department_ids)).size,
  ...extra,
});
const BONUSES = [
  bonus("b1", "مقال الروبوتات-هندسة الميكاترونيكس", -19, -2, [grant("g1", "department", 10, 9, [15])]),
  bonus("b2", "مسابقة تيليجرام قسم الذكاء الاصطناعي", -17, -2, [grant("g2", "department", 10, 11, [12])]),
  bonus("b3", "فائزين مسابقة اليوم الختامي", -1, -1, [
    grant("g3a", "member", 6, 14, [100]),
    grant("g3b", "member", 5, 15, [101]),
    grant("g3c", "member", 4, 16, [102]),
  ], { event_id: 209 }),
  bonus("b4", "تنظيم مسابقة داخلية", -1, -1, [grant("g4", "department", 15, 10, [15])], { event_id: 209 }),
  bonus("b5", "رعاية تحايا قسم التنظيم", -25, -3, [grant("g5", "department", 15, 12, [24])]),
  bonus("b6", "معرض اليوم الوطني بونس", -75, -70, [grant("g6", "department", 10, null, [15, 12, 14, 21, 23])]),
  bonus("b7", "تأخير رفع التقرير", -80, -79, [grant("g7", "department", -5, null, [22], "تأخير")], { is_public: false }),
];

const customDepartment = (id) => ({
  event_id: id,
  start_datetime: dt(-3, 10),
  end_datetime: dt(-3, 12),
  event_name: "مشاركة في معرض الأندية",
  point_details: [
    { log_id: 9001, departments_id: [11, 14], points: 15, action_id: 2, action_name: "Organizing an event" },
    { log_id: 9002, departments_id: [23], points: 10, action_id: null, action_name: "تغطية المعرض" },
  ],
});
const customMember = (id) => ({
  event_id: id,
  start_datetime: dt(-3, 10),
  end_datetime: dt(-3, 12),
  event_name: "مشاركة في معرض الأندية",
  point_details: [{ log_id: 9101, member_ids: [100, 101, 102], points: 5, action_id: 5, action_name: "Volunteering" }],
});

const eventDetails = (id) => {
  const e = EVENTS.find((x) => String(x.id) === String(id)) ?? EVENTS[0];
  return {
    event: { ...e, level: "beginner" },
    attendance_points: 2,
    actions: [
      { action_id: 1, ar_action_name: "تنظيم فعالية", department_id: 11, department_ar_name: "تطوير التطبيقات" },
      { action_id: 3, ar_action_name: "حضور فعالية", department_id: 11, department_ar_name: "تطوير التطبيقات" },
    ],
    content_links: [
      { id: "cl1", label: "شرائح اليوم الأول", url: "https://docs.google.com/presentation/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit", kind: "slides", published: true, created_at: "2026-10-08T10:00:00" },
      { id: "cl2", label: "ملف التمارين", url: "https://drive.google.com/file/d/1ZyXwVuTsRqPoNmLkJiHgFeDcBa/view", kind: "slides", published: false, created_at: "2026-10-09T12:30:00" },
      { id: "cl3", label: "تسجيل اليوم الأول", url: "https://youtu.be/dQw4w9WgXcQ", kind: "recording", published: true, created_at: "2026-10-10T09:15:00" },
      { id: "cl4", label: "تقرير الفعالية الختامي", url: "https://media.gdg-q.com/events/209/report.pdf", kind: "report", published: true, created_at: "2026-10-11T14:20:00" },
      { id: "cl5", label: "صورة جماعية للمشاركين", url: "https://media.gdg-q.com/events/209/group-photo.jpg", kind: "photo", published: false, created_at: "2026-10-11T15:05:00" },
    ],
    responsible: { member_id: 1, name: "Ibrahim" },
    created_by: { member_id: 9, name: "Abdullah" },
  };
};

const job = (id, job_type, status, total, succeeded, failed, minutesAgo, extra = {}) => ({
  id,
  job_type,
  status,
  created_by: 1,
  event_id: 198,
  total,
  succeeded,
  failed,
  error: null,
  created_at: at(-minutesAgo * 60_000),
  started_at: status === "queued" ? null : at(-minutesAgo * 60_000 + 20_000),
  finished_at: ["succeeded", "partial", "failed"].includes(status) ? at(-minutesAgo * 60_000 + 240_000) : null,
  ...extra,
});
const JOBS = [
  job(77, "event-certificate", "running", 48, 31, 0, 2),
  job(76, "blast", "succeeded", 1284, 1284, 0, 45, { event_id: null }),
  job(75, "acceptance", "partial", 142, 139, 3, 180, { event_id: 211, error: "3 addresses bounced" }),
  job(74, "direct-email", "failed", 1, 0, 1, 1440, { event_id: null, error: "SMTP authentication failed" }),
  job(73, "custom-email", "succeeded", 86, 86, 0, 2880, { event_id: 209 }),
];

const total = (id, name, ar, type, points) => ({ department_id: id, department_name: name, ar_department_name: ar, department_type: type, total_points: points });
const DEPARTMENT_POINTS = {
  practical: [
    total(13, "Artificial Intelligence", "الذكاء الاصطناعي", "practical", 268),
    total(11, "Mobile Development", "تطوير التطبيقات", "practical", 241),
    total(12, "Web Development", "تطوير الويب", "practical", 214),
    total(14, "Cybersecurity", "الأمن السيبراني", "practical", 190),
  ],
  administrative: [
    total(21, "Design", "التصميم", "administrative", 109),
    total(22, "Logistics", "اللوجستيات", "administrative", 50),
  ],
};

export default [
  { path: /^\/events$/, body: EVENTS },
  {
    path: /^\/bonuses$/,
    body: ({ query }) => (query.event_id ? BONUSES.filter((b) => String(b.event_id) === query.event_id) : BONUSES),
  },
  { path: /^\/bonuses\/[^/]+$/, body: ({ pathname }) => BONUSES.find((b) => b.id === pathname.split("/").pop()) ?? BONUSES[0] },
  { path: /^\/events\/\d+\/details$/, body: ({ pathname }) => eventDetails(pathname.split("/")[2]) },
  { path: /^\/custom\/departments\/\d+$/, body: ({ pathname }) => customDepartment(Number(pathname.split("/").pop())) },
  { path: /^\/custom\/members\/\d+$/, body: ({ pathname }) => customMember(Number(pathname.split("/").pop())) },
  { path: /^\/departments$/, body: DEPARTMENTS },
  { path: /^\/members$/, body: MEMBERS },
  {
    path: /^\/actions$/,
    body: {
      composite_actions: [[ACTIONS[0], ACTIONS[2]]],
      department_actions: ACTIONS.filter((a) => a.action_type === "department"),
      member_actions: ACTIONS.filter((a) => a.action_type === "member"),
      custom_actions: ACTIONS.filter((a) => a.action_type === "bonus"),
    },
  },
  { path: /^\/actions\/all$/, body: ACTIONS },
  { path: /^\/points\/departments\/total$/, body: DEPARTMENT_POINTS },
  {
    path: /^\/points\/departments\/\d+$/,
    body: {
      department: DEPARTMENT_POINTS.practical[1],
      events: [],
      history: [
        { kind: "event", id: "e209", title: "ورشة Git و GitHub", points: 12, occurred_at: "2026-12-23T18:00:00", event_id: 209 },
        { kind: "bonus", id: "b1", title: "تنظيم مسابقة داخلية", points: 15, occurred_at: "2026-12-20T12:00:00", bonus_id: "b1" },
        { kind: "bonus", id: "b2", title: "تأخير رفع التقرير", points: -4, occurred_at: "2026-12-11T12:00:00", bonus_id: "b2" },
        { kind: "event", id: "e201", title: "ملتقى المبتدئين", points: 6, occurred_at: "2026-12-20T18:00:00", event_id: 201 },
      ],
    },
  },
  {
    path: /^\/points\/monthly$/,
    body: {
      semester: 481,
      months: ["2026-09", "2026-10"],
      breakdown: [
        {
          month: "2026-09",
          top_members: [
            { member_id: 100, member_name: "نورة العتيبي", total_points: 90 },
            { member_id: 101, member_name: "خالد الحربي", total_points: 72 },
          ],
          top_departments: {
            administrative: [
              { department_id: 21, department_name: "Design", ar_department_name: "التصميم", department_type: "administrative", total_points: 90 },
            ],
            practical: [
              { department_id: 11, department_name: "Mobile Development", ar_department_name: "تطوير التطبيقات", department_type: "practical", total_points: 180 },
            ],
          },
        },
        {
          month: "2026-10",
          top_members: [
            { member_id: 100, member_name: "نورة العتيبي", total_points: 46 },
            { member_id: 101, member_name: "خالد الحربي", total_points: 41 },
            { member_id: 102, member_name: "سارة المطيري", total_points: 41 },
            { member_id: 103, member_name: "عمر الدوسري", total_points: 35 },
          ],
          top_departments: {
            administrative: [
              { department_id: 21, department_name: "Design", ar_department_name: "التصميم", department_type: "administrative", total_points: 109 },
              { department_id: 22, department_name: "Logistics", ar_department_name: "اللوجستيات", department_type: "administrative", total_points: 50 },
            ],
            practical: [
              { department_id: 15, department_name: "Robotics", ar_department_name: "الروبوتات", department_type: "practical", total_points: 70 },
              { department_id: 12, department_name: "Artificial Intelligence", ar_department_name: "الذكاء الاصطناعي", department_type: "practical", total_points: 41 },
            ],
          },
        },
      ],
    },
  },
  { path: /^\/emails\/jobs\/\d+$/, body: ({ pathname }) => JOBS.find((j) => String(j.id) === pathname.split("/").pop()) ?? JOBS[0] },
  { path: /^\/emails\/stats\/dashboard$/, body: { addresses: { "info@kerneltics.com": { usage: 412 }, "gdg.qu1@gmail.com": { usage: 1290 } }, by_type: { acceptance: 210, "event-certificate": 132, blast: 1284, "manual-certificate": 4 }, total_24h: 342 } },
];


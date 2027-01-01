// Sample projects for the /projects UI preview. Sample data only.
import { DEPARTMENTS, at, iso } from "./core.mjs";

const H = 3_600_000;
const DAY = 24 * H;
const department = ({ id, name, ar_name }) => ({ id, name, ar_name });
const person = (id, name) => ({ id, name });
const meta = (total) => ({ total, page: 1, page_size: 20, total_pages: 1 });

const shot = (id, from, w, h) => ({
  id,
  width: w,
  height: h,
  url: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#eef2fb"/><rect width="100%" height="${h / 9}" fill="${from}"/><rect x="${w * 0.06}" y="${h * 0.2}" width="${w * 0.4}" height="${h * 0.3}" rx="16" fill="#fff"/><rect x="${w * 0.52}" y="${h * 0.2}" width="${w * 0.4}" height="${h * 0.66}" rx="16" fill="#fff"/><rect x="${w * 0.06}" y="${h * 0.56}" width="${w * 0.4}" height="${h * 0.3}" rx="16" fill="${from}" opacity=".35"/></svg>`,
  )}`,
});

const EVENT = { flutter: { id: 209, name: "معسكر Flutter", image_url: null, start_date: iso(-30) }, ai: { id: 220, name: "دورة تعلم الآلة", image_url: null, start_date: iso(-50) } };

const row = (id, name, dept, event, owner, extra = {}) => ({
  id, name, type: "software", excerpt: "تطبيق يساعد الطلاب يلقون قاعاتهم.", cover: null, event: EVENT[event], department: department(DEPARTMENTS[dept]),
  owner, teammates: [], is_featured: false, published_at: null, status: "pending", is_hidden: false, submitted_at: at(-3 * DAY), round: 1, edited_at: null, ...extra,
});

const ROWS = [
  row("p1", "وين قاعتي؟", "mobile", "flutter", person(100, "نورة العتيبي"), { cover: shot("i1", "#1967d2", 1200, 800), round: 2, submitted_at: at(-4 * DAY), teammates: [person(101, "عبدالله الحربي"), person(102, "ريم السبيعي")] }),
  row("p2", "Date palm disease detection from phone pictures", "ai", "ai", person(103, "فهد المطيري"), { type: "ai", submitted_at: at(-26 * H) }),
  row("p3", "حاسبة المعدل", "mobile", "flutter", person(104, "سارة القحطاني"), { submitted_at: at(-2 * H) }),
];
const PUBLISHED = [
  row("p4", "مذكرتي", "mobile", "flutter", person(105, "محمد الدوسري"), { status: "approved", published_at: at(-6 * DAY), is_featured: true, cover: shot("i4", "#188038", 1200, 800) }),
  row("p5", "Quran memorisation tracker", "ai", "ai", person(null, "Deleted member"), { status: "approved", published_at: at(-40 * DAY), edited_at: at(-DAY) }),
];

const CONTENT = `<p>كل فصل نضيع أول أسبوع ندور القاعات. سوينا تطبيق يعطيك أقصر طريق من مكانك لقاعتك.</p><h2>كيف يشتغل</h2><ul><li>خريطة لكل دور في الكلية</li><li>أقصر طريق بخوارزمية <code>Dijkstra</code></li></ul><pre dir="ltr"><code class="language-dart">final path = graph.shortest(
  from: here,
  to: Room.parse('B-204'),
);</code></pre><p>جربه 40 طالب في الأسبوع الأول.</p>`;

const detail = (id) => {
  const base = [...ROWS, ...PUBLISHED].find((p) => p.id === id) ?? ROWS[0];
  const pending = base.status === "pending";
  return {
    ...base,
    content_html: CONTENT,
    images: base.cover ? [base.cover, shot("i2", "#f9ab00", 900, 700), shot("i3", "#c5221f", 900, 700)] : [],
    references: [{ label: "فيديو التجربة", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }],
    github_url: "https://github.com/example/where-is-my-room",
    version: 4,
    owner_full_name: `${base.owner.name}`,
    reviews: [
      ...(base.round > 1 || !pending
        ? [{ round: 1, submitted_at: at(-9 * DAY), decision: pending ? "rejected" : "approved", reason: pending ? "أضف صورة للتطبيق وهو شغال، واشرح كيف نجربه." : null, decided_by: "سارة العلي", decided_at: at(-8 * DAY) }]
        : []),
      ...(pending ? [{ round: base.round, submitted_at: base.submitted_at, decision: null, reason: null, decided_by: null, decided_at: null }] : []),
    ],
    can: { review: pending, hide: !pending, feature: !pending && !base.is_hidden, delete: true },
  };
};

const month = (back) => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1)).toISOString().slice(0, 10);
};
const STATS = {
  events: [
    { event_id: 209, event_name: "معسكر Flutter", starts_at: `${iso(-30)}T18:00:00`, registered: 64, submitted: 19, published: 14 },
    { event_id: 220, event_name: "دورة تعلم الآلة", starts_at: `${iso(-50)}T18:00:00`, registered: 120, submitted: 11, published: 9 },
    { event_id: 211, event_name: "معسكر الأمن السيبراني", starts_at: `${iso(-3)}T18:00:00`, registered: 38, submitted: 0, published: 0 },
  ],
  months: [0, 0, 0, 2, 5, 3, 0, 0, 1, 6, 9, 4].map((published, i) => ({ month: month(11 - i), published })),
  review_time: { decided: 27, median_hours: 31.4, longest_hours: 190, waiting: 3, oldest_waiting_hours: 96 },
  resubmissions: { rejected: 8, resubmitted: 6, approved: 5 },
  visits: { days: 30, gallery: 1284, projects: 932, top: [{ project_id: "p4", name: "مذكرتي", visits: 210 }, { project_id: "p5", name: "Quran memorisation tracker", visits: 134 }] },
};

const EVENTS = [
  { id: 209, name: "معسكر Flutter", start_datetime: `${iso(-30)}T18:00:00`, department: department(DEPARTMENTS.mobile), accepts_projects: true, projects: 19, can_change: true },
  { id: 220, name: "دورة تعلم الآلة", start_datetime: `${iso(-50)}T18:00:00`, department: department(DEPARTMENTS.ai), accepts_projects: true, projects: 2, can_change: true },
  { id: 212, name: "هاكاثون الجامعة", start_datetime: `${iso(-12)}T18:00:00`, department: department(DEPARTMENTS.web), accepts_projects: false, projects: 0, can_change: true },
];

export default [
  // PROJECTS=off previews the app with the gallery switched off.
  { path: /^\/project-gallery$/, body: { enabled: process.env.PROJECTS !== "off" } },
  { path: /^\/projects\/admin\/stats$/, body: STATS },
  { path: /^\/projects\/admin\/events$/, body: EVENTS },
  { path: /^\/projects\/admin$/, body: ({ query }) => {
    const items = query.status === "pending" ? ROWS : query.status === "approved" ? PUBLISHED : [];
    return { items, meta: meta(items.length) };
  } },
  { path: /^\/projects\/admin\/[\w-]+$/, body: ({ pathname }) => detail(pathname.split("/").pop()) },
];

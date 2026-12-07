// Delivery points (GDG-59): the request's `kpi`, each task's `extras`, and the
// Points page's "Monthly target" tab. Sample data only. Sorts before a-roles.mjs
// and a-stations.mjs, which add `withDeliveryPoints` to the request they answer.

import { at, detail } from "./core.mjs";

const H = 3_600_000;

// Delivery points (GDG-59), as Backend/app/services/pipeline_kpi.py works them out for the sample.
const ITEMS = {
  design: [["poster", 25, "required"], ["template", 10, "form"], ["on_time", 5, "on_time"]],
  logistics: [["confirmed", 12, "required"], ["hospitality", 8, "tick"], ["meet_link", 5, "form", "online"], ["bus", 10, "tick", "on_site"], ["organised", 10, "tick", null, true], ["on_time", 5, "on_time"]],
  media: [["whatsapp_telegram", 10, "required"], ["instagram", 5, "form"], ["x", 5, "form"], ["tiktok", 5, "form"], ["campaign", 10, "tick"], ["on_time", 5, "on_time"], ["coverage", 10, "tick", null, true]],
};
// The sample's ticks: Logistics provided hospitality on the in-review requests; the Web meetup ran a campaign.
const TICKS = { r4: { logistics: ["hospitality"], media: ["campaign"] }, r6: { logistics: ["hospitality", "organised"], media: ["campaign", "coverage"] } };
const TEMPLATES = { r6: { template_url: "https://docs.google.com/presentation/d/1", template_name: null } };

export function withDeliveryPoints(d, p) {
  if (!d.start_date || d.stage === "draft") return d;
  const modes = new Set(Object.values(d.details?.day_modes ?? {}));
  const today = new Date().toISOString().slice(0, 10);
  const locks = new Date(new Date(d.end_date).getTime() + 3 * 86_400_000).toISOString().slice(0, 10);
  const tasks = d.tasks.map((t) => {
    const deliverable = t.team === "design" && TEMPLATES[d.id] ? { ...t.deliverable, ...TEMPLATES[d.id] } : t.deliverable;
    const ticked = TICKS[d.id]?.[t.team] ?? [];
    const extras = ITEMS[t.team]
      .filter(([, , kind, only]) => kind === "tick" && (!only || modes.has(only)))
      .map(([item, , , , after]) => ({
        item,
        done: ticked.includes(item),
        done_by: ticked.includes(item) ? { member_id: 7, name: "Sara" } : null,
        done_at: ticked.includes(item) ? at(-H) : null,
        opens_on: after ? d.end_date : null,
        closes_on: locks,
      }));
    return { ...t, deliverable, extras: t.status === "brief" ? [] : extras };
  });
  const reached = (team) => tasks.find((t) => t.team === team && t.status !== "brief");
  const teams = Object.entries(ITEMS).map(([team, items]) => {
    const task = reached(team);
    const rows = items.map(([item, points, kind, only, after]) => {
      if (only && !modes.has(only)) return { item, points, kind, state: "na" };
      const del = task?.deliverable ?? {};
      const on =
        !!task &&
        (kind === "tick"
          ? (TICKS[d.id]?.[team] ?? []).includes(item)
          : kind === "on_time"
            ? task.status === "done"
            : item === "poster"
              ? !!del.poster_url
              : item === "template"
                ? !!del.template_url
                : item === "confirmed"
                  ? task.status === "done"
                  : item === "meet_link"
                    ? !!del.meet_link
                    : (del.platforms ?? []).includes(item));
      const state = on ? "on" : today > locks ? "missed" : kind === "on_time" ? "waiting" : after && today < d.end_date ? "later" : "open";
      return { item, points, kind, state };
    });
    const earned = rows.filter((r) => r.state === "on").reduce((a, r) => a + r.points, 0);
    const max = rows.filter((r) => r.state !== "na").reduce((a, r) => a + r.points, 0);
    return { team, earned, max, items: rows };
  });
  const canTick = ["design", "logistics", "media"].filter(
    (team) => reached(team) && d.stage !== "cancelled" && today <= locks && (p.super || p.teams.includes(team)),
  );
  return {
    ...d,
    tasks,
    actions: {
      ...d.actions,
      can_tick: canTick,
      can_upload_template: (p.super || p.teams.includes("design")) && !!reached("design") && today <= d.end_date && d.stage !== "cancelled",
    },
    // Only `kpi.view` (the super admin persona) gets the points.
    kpi: p.super ? { teams, locks_on: locks, counted: d.stage === "published" } : null,
  };
}


const DEPARTMENTS = [
  [13, "Design", "التصميم", "#e37400", 70],
  [14, "Logistics", "اللوجستيات", "#1e8e3e", 77],
  [15, "Media", "الإعلام", "#a142f4", 55],
  [11, "Mobile Development", "تطوير التطبيقات", "#4285f4", 0],
  [10, "Web Development", "تطوير الويب", "#34a853", 0],
  [12, "Artificial Intelligence", "الذكاء الاصطناعي", "#fbbc04", 0],
  [16, "Cyber Security", "الأمن السيبراني", "#ea4335", 0],
];

function targets(month, saved) {
  return {
    month,
    semester_hijri_code: 14481,
    departments: DEPARTMENTS.map(([department_id, name, ar_name, color, delivery_points]) => ({
      department_id,
      name,
      ar_name,
      color,
      delivery_points,
      target: saved?.[department_id] ?? null,
    })),
    set_by: saved ? { member_id: 1, name: "Ibrahim" } : null,
    set_at: saved ? new Date(Date.now() - 2 * 86_400_000).toISOString() : null,
  };
}

const thisMonth = () => new Date().toISOString().slice(0, 7);

const TEAM_OF = { super: [], design: ["design"], logistics: ["logistics"], media: ["media"], dept: [] };

export default [
  // Ticking an extra answers with the request as the backend would after it.
  {
    method: "PUT",
    path: /^\/pipeline\/requests\/[\w-]+\/tasks\/\w+\/extras\/\w+$/,
    body: ({ pathname, body, as }) => {
      const [, , , id, , team, , item] = pathname.split("/");
      const ticks = ((TICKS[id] ??= {})[team] ??= []);
      if (body.done && !ticks.includes(item)) ticks.push(item);
      if (!body.done) ticks.splice(ticks.indexOf(item) >>> 0, ticks.includes(item) ? 1 : 0);
      return withDeliveryPoints(detail(id), { super: as === "super" || !as, teams: TEAM_OF[as] ?? [] });
    },
  },
  {
    path: /^\/kpi\/targets$/,
    body: ({ query }) => {
      const month = query.month ?? thisMonth();
      // Last month was set; this one is still open.
      return targets(month, month < thisMonth() ? { 13: 40, 14: 50, 15: 35, 11: 30 } : null);
    },
  },
  {
    method: "PUT",
    path: /^\/kpi\/targets\/\d{4}-\d{2}$/,
    body: ({ pathname, body }) =>
      targets(pathname.split("/").pop(), Object.fromEntries(body.targets.filter((t) => t.points).map((t) => [t.department_id, t.points]))),
  },
];

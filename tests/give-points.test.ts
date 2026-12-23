import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Node's strip-types runner requires the source extension.
import * as give from "../lib/give-points.ts";

const action = (id: number, ar: string, type: "department" | "member" | "bonus", points: number, usage = 0) => ({
  id, action_name: ar, ar_action_name: ar, action_type: type, points, usage_count: usage, order: id, is_hidden: false, is_attendable: false,
});
const actions = [
  action(1, "نشر محتوى تعليمي", "department", 10, 51),
  action(2, "تنظيم مسابقة داخلية", "department", 15, 49),
  action(3, "المركز الاول", "member", 3, 1),
  action(4, "المركز الأول", "member", 6, 9),
  action(5, "المركز الثاني", "member", 5, 9),
  action(6, "شكر", "bonus", 5, 2),
];

test("reasons fit the recipients and the most used come first", () => {
  assert.deepEqual(give.reasonsFor(actions, "department").map((a: { id: number }) => a.id), [1, 2, 6]);
  assert.deepEqual(give.reasonsFor(actions, "member").map((a: { id: number }) => a.id), [4, 5, 6, 3]);
});

test("winners use the most used placement reasons, and fall back to 6 · 5 · 4", () => {
  const groups = give.winnersGroups(actions, ["1st", "2nd", "3rd"]);
  assert.deepEqual(groups.map((g: { reasonId: number | null; label: string | null; points: number }) => [g.reasonId, g.label, g.points]), [
    [4, null, 6],
    [5, null, 5],
    [null, "3rd", 4],
  ]);
});

test("the payload keeps a reason's own amount unless it was changed", () => {
  const draft = {
    title: " مقال الروبوتات ",
    date: "2026-11-18",
    eventId: null,
    isPublic: true,
    groups: [
      { key: "a", kind: "department" as const, ids: [7], reasonId: 1, label: null, points: 10, minus: false },
      { key: "b", kind: "department" as const, ids: [8], reasonId: 1, label: null, points: 12, minus: false },
      { key: "c", kind: "member" as const, ids: [3, 4], reasonId: null, label: null, points: 2, minus: true },
      { key: "d", kind: "member" as const, ids: [], reasonId: null, label: null, points: 9, minus: false },
    ],
  };
  const payload = give.givePayload(draft, actions);
  assert.equal(payload.title, "مقال الروبوتات");
  assert.equal(payload.given_at, "2026-11-18T10:00:00");
  assert.equal(payload.grants.length, 3);
  assert.equal(payload.grants[0].points_override, false);
  assert.equal(payload.grants[1].points_override, true);
  assert.equal(payload.grants[2].points, -2);
  assert.deepEqual(payload.grants[2].member_ids, [3, 4]);
  assert.deepEqual(give.giveTotals(draft), { total: 10 + 12 - 4, recipients: 4 });
});

test("restricted admins give only values-list reasons at their own amounts", () => {
  const base = { title: "x", date: "2026-11-18", eventId: null, isPublic: true };
  const ok = { ...base, groups: [{ key: "a", kind: "department" as const, ids: [7], reasonId: 1, label: null, points: 10, minus: false }] };
  const changed = { ...base, groups: [{ ...ok.groups[0], points: 11 }] };
  const free = { ...base, groups: [{ ...ok.groups[0], reasonId: null }] };
  assert.deepEqual(give.giveIssues(ok, true, actions), []);
  assert.deepEqual(give.giveIssues(changed, true, actions), ["reason"]);
  assert.deepEqual(give.giveIssues(free, true, actions), ["reason"]);
  assert.deepEqual(give.giveIssues(free, false, actions), []);
  assert.deepEqual(give.giveIssues({ ...base, title: " ", groups: [] }, false, actions), ["title", "recipients"]);
});

test("typing part of a name finds it, starts of words first", () => {
  const options = [
    { id: 1, label: "الذكاء الاصطناعي وتحليل البيانات" },
    { id: 2, label: "الروبوتات" },
    { id: 3, label: "تطوير الويب" },
  ];
  assert.deepEqual(give.matchOptions(options, "رو", []).map((o: { id: number }) => o.id), [2]);
  assert.deepEqual(give.matchOptions(options, "الو", []).map((o: { id: number }) => o.id), [3]);
  assert.deepEqual(give.matchOptions(options, "ال", [2]).map((o: { id: number }) => o.id), [1, 3]);
  assert.deepEqual(give.matchOptions(options, "", []), []);
});

test("events nearest the date come first", () => {
  const events = [
    { id: 1, name: "معرض اليوم الوطني", start_datetime: "2026-09-23T10:00:00" },
    { id: 2, name: "معسكر الروبوتات", start_datetime: "2026-11-14T10:00:00" },
    { id: 3, name: "ورشة Git", start_datetime: "2026-12-06T10:00:00" },
  ];
  assert.deepEqual(give.suggestEvents(events, "2026-11-18", "", 2).map((e: { id: number }) => e.id), [2, 3]);
  assert.deepEqual(give.suggestEvents(events, "2026-11-18", "git").map((e: { id: number }) => e.id), [3]);
});

test("editing an old grant keeps its sign and free-text label", () => {
  const draft = give.draftFromBonus({
    id: "b", title: "t", event_id: 4, semester_id: "s", given_at: "2026-10-01T10:00:00", is_public: false,
    created_by: null, created_at: "", updated_at: "",
    grants: [{ id: "g", recipient_type: "department" as const, points: -5, source_action_id: null, label_en: "Late", label_ar: "تأخير", member_ids: [], department_ids: [2], created_at: "" }],
  });
  assert.equal(draft.date, "2026-10-01");
  assert.deepEqual([draft.groups[0].points, draft.groups[0].minus, draft.groups[0].label, draft.groups[0].grantId], [5, true, "تأخير", "g"]);
  assert.equal(give.givePayload(draft, actions, true).grants[0].id, "g");
});

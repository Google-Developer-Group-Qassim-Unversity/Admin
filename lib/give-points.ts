/**
 * The "Give points" sheet as plain data: what the admin filled in, what it
 * sends to `POST /bonuses` or `PUT /bonuses/{id}`, and what is still missing.
 * No React here, so tests/give-points.test.ts can run it under node.
 *
 * One bonus has a title, a date, maybe an event, and one or more groups. A
 * group is one grant: some departments or some members, the same amount each,
 * with an optional reason from the values list (`actions`).
 */
import type { ActionWithUsage, BonusDetail, BonusGrantInput, CreateBonusPayload } from "./api-types";

export type RecipientKind = "department" | "member";

export interface GiveGroup {
  key: string;
  /** The existing grant, when editing. */
  grantId?: string;
  kind: RecipientKind;
  ids: number[];
  /** A reason from the values list; it fills `points`. */
  reasonId: number | null;
  /** A label without a values-list reason (an old grant's free text). */
  label: string | null;
  /** Always positive; `minus` makes it a deduction. */
  points: number;
  minus: boolean;
}

export interface GiveDraft {
  title: string;
  /** yyyy-mm-dd, the club's local day. */
  date: string;
  eventId: number | null;
  isPublic: boolean;
  groups: GiveGroup[];
}

export type GiveIssue = "title" | "recipients" | "points" | "reason";

let nextKey = 0;
export const groupKey = () => `g${++nextKey}`;

export function emptyGroup(kind: RecipientKind = "department"): GiveGroup {
  return { key: groupKey(), kind, ids: [], reasonId: null, label: null, points: 10, minus: false };
}

/** yyyy-mm-dd for a local date. */
export function dayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function emptyDraft(today: Date, event?: { id: number; start_datetime: string } | null): GiveDraft {
  return {
    title: "",
    date: event ? event.start_datetime.slice(0, 10) : dayOf(today),
    eventId: event?.id ?? null,
    isPublic: true,
    groups: [emptyGroup()],
  };
}

/** A fresh draft for "save and add another": same date and event, nothing else. */
export function nextDraft(previous: GiveDraft): GiveDraft {
  return { ...previous, title: "", groups: [emptyGroup(previous.groups[0]?.kind)] };
}

export function draftFromBonus(bonus: BonusDetail): GiveDraft {
  return {
    title: bonus.title,
    date: bonus.given_at.slice(0, 10),
    eventId: bonus.event_id,
    isPublic: bonus.is_public,
    groups: bonus.grants.map((grant) => ({
      key: groupKey(),
      grantId: grant.id,
      kind: grant.recipient_type,
      ids: grant.recipient_type === "member" ? grant.member_ids : grant.department_ids,
      reasonId: grant.source_action_id,
      label: grant.source_action_id === null ? grant.label_ar ?? grant.label_en : null,
      points: Math.abs(grant.points),
      minus: grant.points < 0,
    })),
  };
}

export const signedPoints = (group: Pick<GiveGroup, "points" | "minus">) => (group.minus ? -1 : 1) * group.points;

/** Reasons that fit a group: the recipient's own type, plus the general (`bonus`) ones, most used first. */
export function reasonsFor(actions: readonly ActionWithUsage[], kind: RecipientKind): ActionWithUsage[] {
  return actions
    .filter((a) => !a.is_hidden && (a.action_type === kind || a.action_type === "bonus") && a.points > 0)
    .sort((a, b) => b.usage_count - a.usage_count || a.order - b.order);
}

const normalize = (text: string) => text.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();

/** The values-list reasons for first, second and third place (the most used of each), if the list has them. */
export function placementReasons(actions: readonly ActionWithUsage[]): (ActionWithUsage | null)[] {
  const member = reasonsFor(actions, "member");
  return ["المركز الاول", "المركز الثاني", "المركز الثالث"].map(
    (name) => member.find((a) => normalize(a.ar_action_name) === name) ?? null,
  );
}

/** Fallback amounts for the winners when the values list has no placement reasons (the club's usual 6 · 5 · 4). */
export const PLACEMENT_POINTS = [6, 5, 4] as const;

export function winnersGroups(actions: readonly ActionWithUsage[], labels: readonly string[]): GiveGroup[] {
  return placementReasons(actions).map((reason, i) => ({
    key: groupKey(),
    kind: "member",
    ids: [],
    reasonId: reason?.id ?? null,
    label: reason ? null : labels[i],
    points: reason?.points ?? PLACEMENT_POINTS[i],
    minus: false,
  }));
}

/**
 * What is missing before the bonus can be given. `restricted` admins (not super
 * admins) give only values-list reasons at their own amounts.
 */
export function giveIssues(draft: GiveDraft, restricted: boolean, actions: readonly ActionWithUsage[]): GiveIssue[] {
  const issues: GiveIssue[] = [];
  const filled = draft.groups.filter((g) => g.ids.length > 0);
  if (!draft.title.trim()) issues.push("title");
  if (filled.length === 0) issues.push("recipients");
  if (filled.some((g) => g.points <= 0)) issues.push("points");
  if (
    restricted &&
    filled.some((g) => {
      const reason = actions.find((a) => a.id === g.reasonId);
      return !reason || g.minus || reason.points !== g.points;
    })
  ) {
    issues.push("reason");
  }
  return issues;
}

function grantInput(group: GiveGroup, actions: readonly ActionWithUsage[], withId: boolean): BonusGrantInput {
  const points = signedPoints(group);
  const reason = group.reasonId === null ? undefined : actions.find((a) => a.id === group.reasonId);
  const base = {
    ...(withId ? { id: group.grantId ?? null } : {}),
    recipient_type: group.kind,
    points,
    member_ids: group.kind === "member" ? group.ids : [],
    department_ids: group.kind === "department" ? group.ids : [],
  };
  if (group.reasonId !== null) {
    return { ...base, source_action_id: group.reasonId, points_override: reason?.points !== points };
  }
  return { ...base, source_action_id: null, label_ar: group.label, label_en: group.label };
}

/** `POST /bonuses`; for `PUT /bonuses/{id}` pass `withIds` and add `event_id`. */
export function givePayload(draft: GiveDraft, actions: readonly ActionWithUsage[], withIds = false): CreateBonusPayload {
  return {
    title: draft.title.trim(),
    given_at: `${draft.date}T10:00:00`,
    is_public: draft.isPublic,
    event_id: draft.eventId,
    grants: draft.groups.filter((g) => g.ids.length > 0).map((g) => grantInput(g, actions, withIds)),
  };
}

/** The footer line: the total, and how many got points. */
export function giveTotals(draft: GiveDraft): { total: number; recipients: number } {
  let total = 0;
  let recipients = 0;
  for (const g of draft.groups) {
    total += signedPoints(g) * g.ids.length;
    recipients += g.ids.length;
  }
  return { total, recipients };
}

/** Events nearest the bonus's date first; a search matches names instead. */
export function suggestEvents<E extends { id: number; name: string; start_datetime: string }>(
  events: readonly E[],
  date: string,
  search: string,
  limit = 5,
): E[] {
  const q = normalize(search.toLowerCase());
  if (q) return events.filter((e) => normalize(e.name.toLowerCase()).includes(q)).slice(0, limit * 2);
  const day = Date.parse(`${date}T12:00:00`);
  return [...events]
    .sort((a, b) => Math.abs(Date.parse(a.start_datetime) - day) - Math.abs(Date.parse(b.start_datetime) - day))
    .slice(0, limit);
}

/** Options whose name contains the typed text, those that start with it first. */
export function matchOptions<O extends { id: number; label: string; hint?: string | null }>(
  options: readonly O[],
  typed: string,
  exclude: readonly number[],
  limit = 6,
): O[] {
  const q = normalize(typed.toLowerCase());
  if (!q) return [];
  const scored: [O, number][] = [];
  for (const option of options) {
    if (exclude.includes(option.id)) continue;
    const label = normalize(option.label.toLowerCase());
    const at = label.indexOf(q);
    if (at >= 0) scored.push([option, at === 0 ? 0 : label.includes(` ${q}`) ? 1 : 2]);
    else if (option.hint && option.hint.toLowerCase().includes(q)) scored.push([option, 3]);
  }
  return scored.sort((a, b) => a[1] - b[1]).slice(0, limit).map(([o]) => o);
}

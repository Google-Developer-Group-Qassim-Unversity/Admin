const DAY_MS = 86_400_000;
const utc = (day: string) => new Date(`${day}T00:00:00Z`);

/** The days as stretches in a row, each its first and last: ["2027-02-07", "2027-02-08", "2027-02-11"] → [[07, 08], [11, 11]]. */
export function stretches(days: readonly string[]): [string, string][] {
  const found: [string, string][] = [];
  for (const day of [...days].sort()) {
    const last = found.at(-1);
    if (last && utc(day).getTime() - utc(last[1]).getTime() === DAY_MS) last[1] = day;
    else found.push([day, day]);
  }
  return found;
}

/** Whether there is a free day somewhere between these. */
export const isApart = (days: readonly string[]) => stretches(days).length > 1;

export function daysBetween(start: string, end: string): string[] {
  const days: string[] = [];
  for (let at = utc(start).getTime(); at <= utc(end).getTime(); at += DAY_MS) days.push(new Date(at).toISOString().slice(0, 10));
  return days;
}

/**
 * Days in the reader's language (`loc` is `intlLocale()`): "7–9 Feb" in a row, "7 and 9 Feb" apart, never a range over a free day.
 * `weekdays` names them where they still fit: "Sunday 7 and Tuesday 9 Feb".
 */
export function daysText(days: readonly string[], loc: string, { weekdays = false }: { weekdays?: boolean } = {}): string {
  const said = (options: Intl.DateTimeFormatOptions, day: string) =>
    new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...options }).format(utc(day));
  const full = { day: "numeric", month: "short" } as const;
  const groups = stretches(days);
  if (groups.length === 1) {
    const [first, last] = groups[0];
    if (first === last) return said(full, first);
    return new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...full }).formatRange(utc(first), utc(last));
  }
  const sameMonth = (a: string, b?: string) => a.slice(0, 7) === b?.slice(0, 7);
  const parts = groups.map(([first, last], i) => {
    // A month is said once, after the last of its days.
    const end = said(sameMonth(last, groups[i + 1]?.[0]) ? { day: "numeric" } : full, last);
    if (first === last) return weekdays && groups.length === 2 ? `${said({ weekday: "long" }, first)} ${end}` : end;
    return `${said(sameMonth(first, last) ? { day: "numeric" } : full, first)} – ${end}`;
  });
  if (loc.startsWith("ar")) return parts.join(" و");
  return parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/**
 * What the pick becomes when a free day is tapped. A picked day is dropped, any other is added: a tap is about its own
 * day and nothing else. Null when it is one more than `max`. Only a pick with no limit, which can be weeks long, fills
 * what is free between its first and last day until it has a gap.
 */
export function tapDay(picked: readonly string[], day: string, max: number | null, isFree: (day: string) => boolean): string[] | null {
  if (picked.includes(day)) return picked.filter((d) => d !== day);
  if (max !== null) return picked.length < max ? [...picked, day].sort() : null;
  if (!picked.length || isApart(picked)) return [...picked, day].sort();
  const [first, last] = [picked[0], picked[picked.length - 1]];
  const fill = (day < first ? daysBetween(day, first) : daysBetween(last, day)).filter((d) => d === day || (!picked.includes(d) && isFree(d)));
  return [...picked, ...fill].sort();
}

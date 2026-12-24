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
 * What the pick becomes when a free day is tapped. The first two taps are the first and last day and fill what is
 * free between them, as a booking is nearly always days in a row. A picked day tapped again is freed alone, which is
 * how a day in the middle is left out. Once the pick has a gap, or the days between would pass `max`, a tap adds
 * only its own day. Null when even that day is one too many.
 */
export function tapDay(picked: readonly string[], day: string, max: number | null, isFree: (day: string) => boolean): string[] | null {
  if (picked.includes(day)) return picked.filter((d) => d !== day);
  const room = max ?? Infinity;
  if (picked.length && !isApart(picked)) {
    const [first, last] = [picked[0], picked[picked.length - 1]];
    const fill = (day < first ? daysBetween(day, first) : daysBetween(last, day)).filter((d) => d === day || (!picked.includes(d) && isFree(d)));
    if (picked.length + fill.length <= room) return [...picked, ...fill].sort();
  }
  return picked.length < room ? [...picked, day].sort() : null;
}

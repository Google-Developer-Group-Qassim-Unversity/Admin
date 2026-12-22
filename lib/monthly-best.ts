import type { MonthlyBestEntry } from "@/lib/api-types";

export interface RankedItem {
  total_points?: number | null;
}

/**
 * Competition ranking (1, 2, 2, 4) so tied winners share a rank on the
 * monthly breakdown. Expects items already sorted descending by `total_points`.
 */
export function rankWithTies<T extends RankedItem>(
  items: readonly T[],
): Array<T & { rank: number }> {
  let lastPoints: number | null = null;
  let lastRank = 0;
  return items.map((item, index) => {
    const score = item.total_points ?? 0;
    const rank = lastPoints !== null && score === lastPoints ? lastRank : index + 1;
    lastPoints = score;
    lastRank = rank;
    return { ...item, rank };
  });
}

/**
 * Ranks `items` with competition ties and keeps every entry whose rank is
 * within `cutoff`, so people tied at the cutoff rank are never dropped.
 */
export function topRankedWithTies<T extends RankedItem>(
  items: readonly T[],
  cutoff: number,
): Array<T & { rank: number }> {
  return rankWithTies(items).filter((item) => item.rank <= cutoff);
}

function entryHasPoints(entry: MonthlyBestEntry): boolean {
  return (
    entry.top_members.length > 0 ||
    entry.top_departments.practical.length > 0 ||
    entry.top_departments.administrative.length > 0
  );
}

/**
 * Picks the latest non-future month in the semester that has logged points,
 * falling back to the latest non-future month (or the last listed month if
 * all listed months are in the future).
 */
export function defaultMonthlySelection(
  breakdown: readonly MonthlyBestEntry[],
  months: readonly string[],
  currentMonth?: string,
): string {
  const isAllowed = (month: string) => !currentMonth || month <= currentMonth;

  for (let i = breakdown.length - 1; i >= 0; i -= 1) {
    if (isAllowed(breakdown[i].month) && entryHasPoints(breakdown[i])) {
      return breakdown[i].month;
    }
  }
  for (let i = months.length - 1; i >= 0; i -= 1) {
    if (isAllowed(months[i])) {
      return months[i];
    }
  }
  return months[months.length - 1] ?? "";
}

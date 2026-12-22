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

function entryHasPoints(entry: MonthlyBestEntry): boolean {
  return (
    entry.top_members.length > 0 ||
    entry.top_departments.practical.length > 0 ||
    entry.top_departments.administrative.length > 0
  );
}

/**
 * Picks the latest month in the semester that has logged points, falling back
 * to the most recent month listed for the semester.
 */
export function defaultMonthlySelection(
  breakdown: readonly MonthlyBestEntry[],
  months: readonly string[],
): string {
  for (let i = breakdown.length - 1; i >= 0; i -= 1) {
    if (entryHasPoints(breakdown[i])) {
      return breakdown[i].month;
    }
  }
  return months[months.length - 1] ?? "";
}

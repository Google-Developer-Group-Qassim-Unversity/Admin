import type { EventFeedbackSummary } from "@/lib/api-types";

export const RATING_LEVELS = [5, 4, 3, 2, 1] as const;

export interface RatingBucket {
  rating: 5 | 4 | 3 | 2 | 1;
  count: number;
  percent: number;
}

/**
 * Turns Backend's `rating_distribution` map into ordered 5→1 buckets with
 * rounded percentages safe for progress bars (0% when total count is 0).
 */
export function buildRatingBuckets(summary: Pick<EventFeedbackSummary, "count" | "rating_distribution">): RatingBucket[] {
  const total = summary.count > 0 ? summary.count : 0;
  return RATING_LEVELS.map((rating) => {
    const raw = summary.rating_distribution?.[String(rating)] ?? 0;
    const count = Number.isFinite(raw) && raw > 0 ? raw : 0;
    const percent = total > 0 ? Math.round((count / total) * 100) : 0;
    return { rating, count, percent };
  });
}

"use client";

import { AlertCircle, RefreshCw, Star } from "lucide-react";
import { useTranslations } from "next-intl";

import { RowsSkeleton, SectionHead } from "@/components/gdg";
import { MemberDetailsTrigger } from "@/components/member-details";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useEventAttendanceFeedback } from "@/hooks/use-event";
import { buildRatingBuckets } from "@/lib/attendance-feedback";
import { useFormatters } from "@/lib/format";
import { parseUtcDateTime } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5] as const;

export function EventFeedbackCard({ eventId }: { eventId: number }) {
  const t = useTranslations("attendance.feedback");
  const tc = useTranslations("common");
  const fmt = useFormatters();

  const feedbackQuery = useEventAttendanceFeedback(eventId, true);
  const data = feedbackQuery.data;
  const buckets = data ? buildRatingBuckets(data) : [];

  return (
    <Card aria-labelledby="attendance-feedback" className="flex min-w-0 flex-col gap-4">
      <SectionHead
        id="attendance-feedback"
        title={t("title")}
        count={data ? data.count : undefined}
        action={
          <IconButton
            label={t("refresh")} size="sm"
            variant="outline"
            onClick={() => void feedbackQuery.refetch()}
            disabled={feedbackQuery.isFetching}
          >
            <RefreshCw className={`size-4 ${feedbackQuery.isFetching ? "animate-spin" : ""}`} />
          </IconButton>
        }
      />

      {feedbackQuery.isPending ? (
        <RowsSkeleton rows={3} />
      ) : feedbackQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("loadFailedDescription")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void feedbackQuery.refetch()}
              disabled={feedbackQuery.isFetching}
            >
              {tc("actions.retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : !data || data.count === 0 ? (
        <EmptyState>{t("empty")}</EmptyState>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Summary + 5->1 rating distribution */}
          <div className="bg-surface-2 grid grid-cols-1 gap-4 rounded-2xl p-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-6">
            <div className="flex flex-col items-start gap-1.5 sm:min-w-36">
              <div dir="ltr" className="flex items-baseline gap-1.5">
                <span className="tabular text-3xl font-bold leading-none">
                  {data.average_rating != null ? data.average_rating.toFixed(1) : "-"}
                </span>
                <span className="text-ink-2 tabular text-sm">/ 5</span>
              </div>
              <div className="flex items-center gap-0.5" aria-hidden="true">
                {STARS.map((star) => (
                  <Star
                    key={star}
                    className={`size-4 ${
                      data.average_rating != null && star <= Math.round(data.average_rating)
                        ? "fill-yellow text-yellow"
                        : "text-line-strong"
                    }`}
                  />
                ))}
              </div>
              <p className="text-ink-2 text-xs">
                {t("responsesCount", { count: data.count })}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              {buckets.map((bucket) => (
                <div key={bucket.rating} className="flex items-center gap-2.5 text-xs">
                  <span className="tabular text-ink-2 inline-flex w-8 shrink-0 items-center justify-end gap-0.5">
                    {bucket.rating}
                    <Star className="fill-yellow text-yellow size-3" aria-hidden="true" />
                  </span>
                  <div className="bg-line-strong/50 h-2 min-w-0 flex-1 overflow-hidden rounded-full">
                    <div
                      className="bg-yellow h-full rounded-full transition-[width]"
                      style={{ width: `${bucket.percent}%` }}
                    />
                  </div>
                  <span className="tabular text-ink-2 w-8 shrink-0 text-end">
                    {bucket.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Individual member feedback items */}
          <ul className="divide-line divide-y">
            {data.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 py-3.5 text-start first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <MemberDetailsTrigger member={{ id: item.member_id, name: item.member_name }}>
                      <span className="text-sm font-semibold hover:underline">
                        <bdi>{item.member_name}</bdi>
                      </span>
                    </MemberDetailsTrigger>
                    <span
                      className="inline-flex items-center gap-0.5"
                      aria-label={t("ratingAria", { rating: item.rating })}
                    >
                      {STARS.map((star) => (
                        <Star
                          key={star}
                          aria-hidden="true"
                          className={`size-3.5 ${
                            star <= item.rating
                              ? "fill-yellow text-yellow"
                              : "text-line-strong"
                          }`}
                        />
                      ))}
                      <bdi dir="ltr" className="text-ink-2 tabular ms-1.5 text-xs">
                        {item.rating} / 5
                      </bdi>
                    </span>
                  </div>
                  <span className="text-ink-2 tabular shrink-0 text-xs">
                    {fmt.custom(parseUtcDateTime(item.updated_at), {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>

                {item.comment ? (
                  <p className="text-ink-2 text-sm leading-relaxed whitespace-pre-wrap break-words">
                    <bdi>{item.comment}</bdi>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

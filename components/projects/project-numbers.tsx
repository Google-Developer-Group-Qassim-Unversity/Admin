"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { CellGrid, RowsSkeleton, SectionHead } from "@/components/gdg";
import { LIST_ROW, RowChevron } from "@/components/list-card";
import { LoadError } from "@/components/projects/load-error";
import { useProjectStats } from "@/hooks/use-projects";
import type { ProjectStats } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/** How the gallery is doing. Every number says what it counts and out of how many. */
export function ProjectNumbers() {
  const t = useTranslations("projects.numbers");
  const query = useProjectStats();

  if (query.isPending) {
    return (
      <Card as="div" flush className="px-4" aria-busy="true">
        <RowsSkeleton rows={5} />
      </Card>
    );
  }
  if (query.isError) {
    return <LoadError title={t("loadFailed")} retry={() => void query.refetch()} busy={query.isFetching} />;
  }
  return (
    <div className="flex flex-col gap-8">
      <Totals stats={query.data} />
      <Events events={query.data.events} />
      <div className="grid gap-8 lg:grid-cols-2">
        <Months months={query.data.months} />
        <TopPages visits={query.data.visits} />
      </div>
    </div>
  );
}

/** "5 hours", and days once there are two of them. */
function useDuration() {
  const t = useTranslations("projects.numbers");
  return (hours: number) =>
    hours < 1 ? t("underHour") : hours < 48 ? t("hours", { count: Math.round(hours) }) : t("days", { count: Math.round(hours / 24) });
}

function Totals({ stats }: { stats: ProjectStats }) {
  const t = useTranslations("projects.numbers");
  const fmt = useFormatters();
  const duration = useDuration();
  const { review_time: time, resubmissions: again, visits } = stats;

  const cells = [
    {
      key: "reviewTime",
      value: time.median_hours == null ? t("none") : duration(time.median_hours),
      context:
        time.median_hours == null || time.longest_hours == null
          ? t("reviewTime.empty")
          : t("reviewTime.context", { decided: time.decided, longest: duration(time.longest_hours) }),
    },
    {
      key: "waiting",
      value: fmt.number(time.waiting),
      context: time.oldest_waiting_hours == null ? t("waiting.empty") : t("waiting.context", { oldest: duration(time.oldest_waiting_hours) }),
    },
    {
      key: "resubmitted",
      value: again.rejected === 0 ? t("none") : t("of", { part: again.approved, whole: again.rejected }),
      context: again.rejected === 0 ? t("resubmitted.empty") : t("resubmitted.context", { again: again.resubmitted }),
    },
    {
      key: "visits",
      value: fmt.number(visits.gallery),
      context: t("visits.context", { projects: visits.projects, days: visits.days }),
    },
  ] as const;

  return (
    <CellGrid className="sm:grid-cols-2 lg:grid-cols-4">
      {cells.map((cell) => (
        <div key={cell.key} className="bg-card flex flex-col gap-1 px-4 py-4 sm:px-5">
          <h2 className="text-ink-2 text-[15px] font-medium">{t(`${cell.key}.title`)}</h2>
          <p className="tabular text-[27px] leading-tight font-bold">{cell.value}</p>
          <p className="text-ink-2 text-[14px] text-pretty">{cell.context}</p>
        </div>
      ))}
    </CellGrid>
  );
}

function Events({ events }: { events: ProjectStats["events"] }) {
  const t = useTranslations("projects.numbers");
  const fmt = useFormatters();
  return (
    <section aria-labelledby="submission-rate">
      <SectionHead id="submission-rate" title={t("rate.title")} />
      <Card as="div" flush>
        {events.length === 0 ? (
          <EmptyState>{t("rate.empty")}</EmptyState>
        ) : (
          <ul className="divide-line divide-y">
            {events.map((event) => {
              const rate = event.registered ? Math.min(event.submitted / event.registered, 1) : 0;
              return (
                <li key={event.event_id} className="flex flex-col gap-2 px-4 py-3.5">
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="cut-name min-w-0 truncate text-[16px] font-bold"><bdi>{event.event_name}</bdi></span>
                    <span className="tabular shrink-0 text-[16px] font-bold">{fmt.percent(rate)}</span>
                  </div>
                  <span aria-hidden="true" className="bg-surface-2 h-2.5 overflow-hidden rounded-full">
                    <span className="block h-full rounded-full bg-[var(--st-blue)]" style={{ width: `${rate * 100}%` }} />
                  </span>
                  <p className="text-ink-2 text-[14px]">
                    {t("rate.context", { submitted: event.submitted, registered: event.registered, published: event.published })}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}

function Months({ months }: { months: ProjectStats["months"] }) {
  const t = useTranslations("projects.numbers");
  const fmt = useFormatters();
  const top = Math.max(...months.map((m) => m.published), 1);
  const total = months.reduce((sum, m) => sum + m.published, 0);
  return (
    <section aria-labelledby="per-month" className="min-w-0">
      <SectionHead id="per-month" title={t("months.title")} />
      <Card as="div" className="px-4 pt-5 pb-3">
        <ol className="flex h-44 items-stretch gap-1 sm:gap-2">
          {months.map(({ month, published }) => (
            <li key={month} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className={cn("tabular text-[13px] font-bold", published === 0 && "text-ink-3 font-medium")}>{fmt.number(published)}</span>
              <span
                aria-hidden="true"
                className={cn("w-full max-w-8 rounded-t-[4px]", published ? "bg-[var(--st-blue)]" : "bg-surface-3")}
                style={{ height: published ? `${(published / top) * 65}%` : 3 }}
              />
              {/* The month's number fits a phone; its name is for screen readers and the title. */}
              <time dateTime={month} title={fmt.custom(month, { month: "long", year: "numeric" })} className="text-ink-2 tabular text-[13px]">
                <span aria-hidden="true">{fmt.custom(month, { month: "numeric" })}</span>
                <span className="sr-only">{fmt.custom(month, { month: "long", year: "numeric" })}</span>
              </time>
            </li>
          ))}
        </ol>
      </Card>
      <p className="text-ink-2 mt-2 text-[14px]">{t("months.context", { count: total })}</p>
    </section>
  );
}

function TopPages({ visits }: { visits: ProjectStats["visits"] }) {
  const t = useTranslations("projects.numbers");
  return (
    <section aria-labelledby="top-projects" className="min-w-0">
      <SectionHead id="top-projects" title={t("top.title")} />
      <Card as="div" flush>
        {visits.top.length === 0 ? (
          <EmptyState size="line">{t("top.empty")}</EmptyState>
        ) : (
          <ol className="[&>li:last-child>a]:border-b-0">
            {visits.top.map((project) => (
              <li key={project.project_id}>
                <Link href={`/projects/${project.project_id}`} className={cn(LIST_ROW, "min-h-13")}>
                  <span className="cut-name min-w-0 flex-1 truncate text-[16px] font-bold"><bdi>{project.name}</bdi></span>
                  <span className="text-ink-2 tabular text-[14px]">{t("top.visits", { count: project.visits })}</span>
                  <RowChevron />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <p className="text-ink-2 mt-2 text-[14px]">{t("top.context", { days: visits.days })}</p>
    </section>
  );
}

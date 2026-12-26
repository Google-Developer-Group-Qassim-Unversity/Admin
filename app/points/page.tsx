"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Inbox, Plus, Sparkles, TrendingDown } from "lucide-react";

import { FloodCard, LoopArt, LoopArtWide } from "@/components/flood-card";
import { IconTile, RowsSkeleton, SectionHead } from "@/components/gdg";
import { RowChevron } from "@/components/list-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { FOCUS, FOCUS_INSIDE } from "@/components/ui/styles";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { usePointRequests } from "@/hooks/use-point-requests";
import { useApi } from "@/lib/api/client";
import type { DepartmentPointsTotals } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";
import { firstAccessiblePointsRoute } from "@/lib/point-requests";
import { cn } from "@/lib/utils";

type Total = DepartmentPointsTotals["practical"][number];

/** How many lines of the history show before "show all". */
const FIRST = 8;

/**
 * The reader's department this semester: its points, its place, where they came
 * from, and how the others are doing. Departments rank among their own kind,
 * as on the members' leaderboard.
 */
export default function DepartmentPointsPage() {
  const t = useTranslations("departmentPoints");
  const locale = useLocale();
  const fmt = useFormatters();
  const router = useRouter();
  const api = useApi();
  const { access, can, isLoading } = useAccess();
  const [picked, setPicked] = React.useState<number | null>(null);
  const [all, setAll] = React.useState(false);

  const mine = access?.departments ?? [];
  const id = picked ?? mine[0]?.id ?? null;
  const none = !isLoading && !mine.length;
  React.useEffect(() => {
    if (none) router.replace(firstAccessiblePointsRoute(access));
  }, [none, access, router]);

  const totals = useQuery({ queryKey: ["points", "departments"], queryFn: () => api.points.departments(), enabled: id !== null });
  const history = useQuery({ queryKey: ["points", "department", id], queryFn: () => api.points.department(id!), enabled: id !== null });
  const reviewing = can("points.request_review");
  const requests = usePointRequests(undefined, reviewing);
  const waiting = reviewing ? (requests.data ?? []).filter((request) => request.status === "pending").length : 0;

  if (id === null) return <RowsSkeleton rows={5} />;

  const failed = totals.isError || history.isError;
  const group = [totals.data?.practical, totals.data?.administrative].find((rows) => rows?.some((row) => row.department_id === id));
  const rows = [...(group ?? [])].sort((a, b) => b.total_points - a.total_points);
  const own = rows.find((row) => row.department_id === id);
  // Equal points share a place.
  const place = own ? rows.filter((row) => row.total_points > own.total_points).length + 1 : 0;
  const ahead = own ? rows.filter((row) => row.total_points > own.total_points).at(-1) : undefined;
  const behind = own ? rows.find((row) => row.total_points < own.total_points) : undefined;
  const name = (row: Total) => (locale === "ar" ? row.ar_department_name || row.department_name : row.department_name || row.ar_department_name);
  const lines = [...(history.data?.history ?? [])].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));

  return (
    <div className="flex flex-col gap-5">
      {mine.length > 1 ? (
        <Toggle
          label={t("pick")}
          value={String(id)}
          onValueChange={(value) => setPicked(Number(value))}
          options={mine.map((d) => ({ value: String(d.id), label: locale === "ar" ? d.ar_name : d.name }))}
          fit
        />
      ) : null}

      {failed ? (
        <EmptyState
          size="line"
          action={
            <Button variant="outline" size="sm" onClick={() => void Promise.all([totals.refetch(), history.refetch()])}>
              {t("retry")}
            </Button>
          }
        >
          {t("failed")}
        </EmptyState>
      ) : null}

      {totals.isPending ? (
        <Skeleton className="h-56 w-full rounded-4xl" />
      ) : own ? (
        <FloodCard tone="yellow" aria-labelledby="own-points" className="flex flex-col sm:min-h-56">
          <LoopArt className="absolute inset-y-0 end-0 -z-10 h-full w-[260px] max-sm:hidden" />
          <LoopArtWide className="-mb-3 h-[84px] w-full sm:hidden" />
          <div className="flex flex-1 flex-col justify-center p-5 sm:max-w-[calc(100%-230px)] sm:p-8">
            <h2 id="own-points" className="text-[20px] font-black text-balance sm:text-[24px]">
              {t(place <= 10 ? `place.${place as 1}` : "place.later", { place, department: name(own) })}
            </h2>
            <p className="tabular mt-1 text-[64px] leading-none font-black sm:text-[76px]">{fmt.number(own.total_points)}</p>
            <p className="text-ink-2 mt-2 text-[16px] font-medium">
              {ahead
                ? t("toNext", { points: ahead.total_points - own.total_points, department: name(ahead) })
                : behind
                  ? t("lead", { points: own.total_points - behind.total_points, department: name(behind) })
                  : t("points", { points: own.total_points })}
            </p>
            {can("points.request") && !can("points.custom") ? (
              <Button asChild size="lg" className="mt-5 w-fit max-sm:w-full">
                <Link href="/points/requests?new=1">
                  <Plus />
                  {t("request")}
                </Link>
              </Button>
            ) : null}
          </div>
        </FloodCard>
      ) : !failed ? (
        <Card as="div" flush><EmptyState>{t("unranked")}</EmptyState></Card>
      ) : null}

      {waiting ? (
        <Card as="div" link className="group flex items-center gap-3 p-4 font-bold sm:p-4">
          <IconTile tone="yellow" icon={Inbox} />
          <Link href="/points/requests" className={cn(FOCUS, "flex flex-1 items-center gap-3 after:absolute after:inset-0 after:rounded-xl")}>
            <span className="flex-1">{t("waiting", { count: waiting })}</span>
            <span className="text-blue-ink text-[15px]">{t("review")}</span>
          </Link>
          <RowChevron />
        </Card>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <Card aria-labelledby="points-from" className="min-w-0">
          <SectionHead id="points-from" title={t("from")} />
          {history.isPending ? (
            <RowsSkeleton rows={5} />
          ) : lines.length ? (
            <ul className="divide-line divide-y">
              {(all ? lines : lines.slice(0, FIRST)).map((line) => {
                const loss = line.points < 0;
                const row = (
                  <>
                    <IconTile tone={loss ? "red" : line.kind === "event" ? "blue" : "green"} icon={loss ? TrendingDown : line.kind === "event" ? CalendarDays : Sparkles} />
                    <span className="min-w-0 flex-1">
                      <span className="cut-name block truncate text-[16px] font-bold"><bdi>{line.title}</bdi></span>
                      <span className="text-ink-2 block text-[14px]">{fmt.custom(line.occurred_at, { day: "numeric", month: "long" })}</span>
                    </span>
                    <span dir="ltr" className={cn("tabular text-[18px] font-black", loss && "text-destructive")}>
                      {loss ? "−" : "+"}{fmt.number(Math.abs(line.points))}
                    </span>
                  </>
                );
                const shape = "flex min-h-16 items-center gap-3 py-2.5";
                return (
                  <li key={line.id}>
                    {line.event_id ? (
                      <Link href={`/events/${line.event_id}/points?from=points`} className={cn(shape, FOCUS_INSIDE, "hover:bg-surface-2 -mx-2.5 rounded-lg px-2.5 transition-colors")}>{row}</Link>
                    ) : (
                      <div className={shape}>{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : !failed ? (
            <EmptyState>{t("noneYet")}</EmptyState>
          ) : null}
          {!all && lines.length > FIRST ? (
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setAll(true)}>{t("showAll", { count: lines.length })}</Button>
          ) : null}
        </Card>

        {rows.length > 1 ? (
          <Card aria-labelledby="others" className="min-w-0">
            <SectionHead id="others" title={t(own?.department_type === "administrative" ? "administrative" : "practical")} />
            <ol className="flex flex-col gap-3.5">
              {rows.map((row) => {
                const top = Math.max(rows[0].total_points, 1);
                const isOwn = row.department_id === id;
                return (
                  <li key={row.department_id} className="flex flex-col gap-1.5">
                    <span className={cn("flex items-baseline justify-between gap-3 text-[15px]", isOwn ? "font-black" : "text-ink-2 font-medium")}>
                      <bdi className="truncate">{name(row)}</bdi>
                      <span className="tabular text-foreground font-bold">{fmt.number(row.total_points)}</span>
                    </span>
                    <span aria-hidden="true" className="bg-surface-2 h-2.5 overflow-hidden rounded-full">
                      <span
                        className={cn("block h-full rounded-full", "animate-bar", isOwn ? "bg-[var(--pill)]" : "bg-[var(--st-blue)]/45")}
                        style={{ width: `${(Math.max(row.total_points, 0) / top) * 100}%` }}
                      />
                    </span>
                  </li>
                );
              })}
            </ol>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

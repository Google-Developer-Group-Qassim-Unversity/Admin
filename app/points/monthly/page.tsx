"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { RowsSkeleton, SectionHead } from "@/components/gdg";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { useAccess } from "@/hooks/use-access";
import { useApi } from "@/lib/api/client";
import type { Member, MonthlyBestDepartment, MonthlyBestMember } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";
import { cn } from "@/lib/utils";
import { defaultMonthlySelection, topRankedWithTies } from "@/lib/monthly-best";

const TOP_OPTIONS = [5, 10, 20] as const;
const MAX_FETCH_TOP = 100;

function currentRiyadhMonth(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" }).slice(0, 7);
}

/** The first three places stand out from the rest. */
const MEDALS: Record<number, string> = {
  1: "bg-yellow text-pill-ink",
  2: "bg-surface-3 text-foreground",
  3: "bg-red-soft text-red-ink",
};

function RankListRow({
  rank,
  primary,
  secondaryParts,
  pointsLabel,
}: {
  rank: number;
  primary: string;
  secondaryParts?: readonly string[];
  pointsLabel: string;
}) {
  return (
    <li className="border-line flex min-h-16 items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
      <span
        className={cn(
          "tabular flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
          MEDALS[rank] ?? "bg-surface-2 text-ink-2",
        )}
      >
        {rank}
      </span>
      <div className="min-w-0 flex-1 text-start">
        <p className="cut-name truncate text-[15px] font-bold">
          <bdi>{primary}</bdi>
        </p>
        {secondaryParts && secondaryParts.length > 0 ? (
          <p className="text-ink-2 truncate text-[13px]">
            {secondaryParts.map((part, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 ? " · " : null}
                <bdi>{part}</bdi>
              </React.Fragment>
            ))}
          </p>
        ) : null}
      </div>
      <span className="tabular shrink-0 text-sm font-bold">{pointsLabel}</span>
    </li>
  );
}

/**
 * Best members and departments per month (GDG-42).
 *
 * Fetches up to 100 ranked rows from `GET /points/monthly` and slices locally
 * by competition rank (`rank <= top`) so entries tied at the cutoff are never
 * silently dropped and changing the Top N filter does not refetch.
 */
export default function MonthlyBestPage() {
  const t = useTranslations("monthlyBest");
  const tc = useTranslations("common.actions");
  const locale = useLocale();
  const fmt = useFormatters();
  const api = useApi();
  const { isSuperAdmin } = useAccess();

  const [semesterOverride, setSemesterOverride] = React.useState<number | undefined>(undefined);
  const [monthOverride, setMonthOverride] = React.useState<string | null>(null);
  const [top, setTop] = React.useState<number>(10);

  const semestersQuery = useQuery({
    queryKey: ["semesters"],
    queryFn: () => api.semesters.list(),
  });

  const membersQuery = useQuery({
    queryKey: ["members", "directory"],
    queryFn: () => api.members.list(),
  });

  const monthlyQuery = useQuery({
    queryKey: ["points", "monthly", { semester: semesterOverride ?? null, top: MAX_FETCH_TOP }],
    queryFn: () => api.points.monthly({ semester: semesterOverride, top: MAX_FETCH_TOP }),
  });

  const visibleSemesters = React.useMemo(() => {
    const list = (semestersQuery.data ?? []).filter((sem) => isSuperAdmin || sem.is_public);
    return [...list].sort((a, b) => b.hijri_code - a.hijri_code);
  }, [semestersQuery.data, isSuperAdmin]);

  const memberById = React.useMemo(() => {
    const map = new Map<number, Member>();
    for (const m of membersQuery.data ?? []) {
      map.set(m.id, m);
    }
    return map;
  }, [membersQuery.data]);

  const activeSemester = semesterOverride ?? monthlyQuery.data?.semester;
  const months = React.useMemo(() => monthlyQuery.data?.months ?? [], [monthlyQuery.data]);
  const breakdown = React.useMemo(() => monthlyQuery.data?.breakdown ?? [], [monthlyQuery.data]);

  const defaultMonth = React.useMemo(
    () => defaultMonthlySelection(breakdown, months, currentRiyadhMonth()),
    [breakdown, months],
  );
  const selectedMonth =
    monthOverride && months.includes(monthOverride) ? monthOverride : defaultMonth;

  const entry = React.useMemo(
    () => breakdown.find((b) => b.month === selectedMonth) ?? null,
    [breakdown, selectedMonth],
  );

  const rankedMembers = React.useMemo(
    () => topRankedWithTies<MonthlyBestMember>(entry?.top_members ?? [], top),
    [entry, top],
  );
  const rankedPractical = React.useMemo(
    () => topRankedWithTies<MonthlyBestDepartment>(entry?.top_departments.practical ?? [], top),
    [entry, top],
  );
  const rankedAdministrative = React.useMemo(
    () => topRankedWithTies<MonthlyBestDepartment>(entry?.top_departments.administrative ?? [], top),
    [entry, top],
  );

  const formatMonth = React.useCallback(
    (month: string) =>
      fmt.custom(`${month}-01T12:00:00`, {
        month: "long",
        year: "numeric",
      }),
    [fmt],
  );

  const monthsDesc = React.useMemo(() => [...months].reverse(), [months]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="text-ink-2 max-w-[60ch] text-[15px]">{t("hint")}</p>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {visibleSemesters.length > 0 && activeSemester != null && (
            <Select
              value={String(activeSemester)}
              onValueChange={(value) => {
                setSemesterOverride(Number(value));
                setMonthOverride(null);
              }}
            >
              <SelectTrigger className="w-full sm:w-[155px]" aria-label={t("semester")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {visibleSemesters.map((sem) => (
                  <SelectItem key={sem.id} value={String(sem.hijri_code)}>
                    <span className="flex items-center gap-2">
                      <span>{sem.name}</span>
                      {sem.is_current && (
                        <Chip tone="outline" className="text-ink-2 px-1.5 py-0 text-[11px] max-sm:text-xs max-sm:[[data-slot=select-trigger]_&]:hidden">
                          {t("current")}
                        </Chip>
                      )}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {monthsDesc.length > 0 && selectedMonth && (
            <Select value={selectedMonth} onValueChange={setMonthOverride}>
              <SelectTrigger className="w-full sm:w-[190px]" aria-label={t("month")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthsDesc.map((m) => (
                  <SelectItem key={m} value={m}>
                    {formatMonth(m)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={String(top)} onValueChange={(value) => setTop(Number(value))}>
            <SelectTrigger className="col-span-2 w-full sm:w-[125px]" aria-label={t("showTop")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TOP_OPTIONS.map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {t("topOption", { count: n })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {monthlyQuery.isPending ? (
        <RowsSkeleton rows={6} />
      ) : monthlyQuery.isError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("loadFailedDescription")}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void monthlyQuery.refetch()}
              disabled={monthlyQuery.isFetching}
            >
              {tc("retry")}
            </Button>
          </AlertDescription>
        </Alert>
      ) : months.length === 0 || !entry ? (
        <Card as="div" flush><EmptyState>{t("noMonths")}</EmptyState></Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="flex flex-col gap-3">
            <SectionHead title={t("topMembers")} count={rankedMembers.length} />
            {rankedMembers.length === 0 ? (
              <Card as="div" flush><EmptyState>{t("noMemberPoints")}</EmptyState></Card>
            ) : (
              <Card as="div" flush>
                <ol>
                {rankedMembers.map((row) => {
                  const fullMember = memberById.get(row.member_id);
                  const primaryName = fullMember?.name || row.member_name;
                  const secondaryParts: string[] = [];
                  if (fullMember?.name && row.member_name && row.member_name !== fullMember.name) {
                    secondaryParts.push(row.member_name);
                  }
                  if (fullMember?.uni_id) {
                    secondaryParts.push(fullMember.uni_id);
                  }
                  return (
                    <RankListRow
                      key={row.member_id}
                      rank={row.rank}
                      primary={primaryName}
                      secondaryParts={secondaryParts}
                      pointsLabel={t("pointsCount", { points: row.total_points ?? 0 })}
                    />
                  );
                })}
              </ol>
              </Card>
            )}
          </section>

          <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-3">
              <SectionHead title={t("practicalDepartments")} count={rankedPractical.length} />
              {rankedPractical.length === 0 ? (
                <Card as="div" flush><EmptyState size="line">{t("noDepartmentPoints")}</EmptyState></Card>
              ) : (
                <Card as="div" flush>
                <ol>
                  {rankedPractical.map((dept) => {
                    const primary =
                      locale === "ar"
                        ? dept.ar_department_name || dept.department_name
                        : dept.department_name;
                    const secondary =
                      locale === "ar"
                        ? dept.department_name !== primary
                          ? dept.department_name
                          : null
                        : dept.ar_department_name && dept.ar_department_name !== primary
                          ? dept.ar_department_name
                          : null;
                    return (
                      <RankListRow
                        key={dept.department_id}
                        rank={dept.rank}
                        primary={primary}
                        secondaryParts={secondary ? [secondary] : undefined}
                        pointsLabel={t("pointsCount", { points: dept.total_points ?? 0 })}
                      />
                    );
                  })}
                </ol>
              </Card>
              )}
            </section>

            <section className="flex flex-col gap-3">
              <SectionHead
                title={t("administrativeDepartments")}
                count={rankedAdministrative.length}
              />
              {rankedAdministrative.length === 0 ? (
                <Card as="div" flush><EmptyState size="line">{t("noDepartmentPoints")}</EmptyState></Card>
              ) : (
                <Card as="div" flush>
                <ol>
                  {rankedAdministrative.map((dept) => {
                    const primary =
                      locale === "ar"
                        ? dept.ar_department_name || dept.department_name
                        : dept.department_name;
                    const secondary =
                      locale === "ar"
                        ? dept.department_name !== primary
                          ? dept.department_name
                          : null
                        : dept.ar_department_name && dept.ar_department_name !== primary
                          ? dept.ar_department_name
                          : null;
                    return (
                      <RankListRow
                        key={dept.department_id}
                        rank={dept.rank}
                        primary={primary}
                        secondaryParts={secondary ? [secondary] : undefined}
                        pointsLabel={t("pointsCount", { points: dept.total_points ?? 0 })}
                      />
                    );
                  })}
                </ol>
              </Card>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

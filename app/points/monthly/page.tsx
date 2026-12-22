"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";

import { EmptyLine, RowsSkeleton, SectionHead } from "@/components/najdi";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApi } from "@/lib/api/client";
import type { Member, MonthlyBestDepartment, MonthlyBestMember } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";
import { defaultMonthlySelection, rankWithTies } from "@/lib/monthly-best";

const TOP_OPTIONS = [5, 10, 20] as const;

function RankListRow({
  rank,
  primary,
  secondary,
  pointsLabel,
}: {
  rank: number;
  primary: string;
  secondary?: string | null;
  pointsLabel: string;
}) {
  return (
    <li className="border-rule flex items-center gap-3 border-b px-4 py-3 last:border-b-0">
      <span
        className={`tabular flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
          rank === 1 ? "bg-foreground text-background" : "bg-sunk text-ink-2"
        }`}
        dir="ltr"
      >
        #{rank}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-bold" dir="auto">
          {primary}
        </p>
        {secondary ? (
          <p className="text-ink-2 truncate text-xs" dir="auto">
            {secondary}
          </p>
        ) : null}
      </div>
      <span className="tabular shrink-0 text-sm font-bold">
        {pointsLabel}
      </span>
    </li>
  );
}

/**
 * Best members and departments per month (GDG-42).
 *
 * Reads `GET /points/monthly`, pairs each `member_id` with the staff member
 * directory so admins see full names and university IDs alongside public names,
 * and shows competition ranks so ties stand out.
 */
export default function MonthlyBestPage() {
  const t = useTranslations("monthlyBest");
  const locale = useLocale();
  const fmt = useFormatters();
  const api = useApi();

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
    queryKey: ["points", "monthly", { semester: semesterOverride ?? null, top }],
    queryFn: () => api.points.monthly({ semester: semesterOverride, top }),
  });

  const sortedSemesters = React.useMemo(() => {
    const list = semestersQuery.data ?? [];
    return [...list].sort((a, b) => b.hijri_code - a.hijri_code);
  }, [semestersQuery.data]);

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
    () => defaultMonthlySelection(breakdown, months),
    [breakdown, months],
  );
  const selectedMonth =
    monthOverride && months.includes(monthOverride) ? monthOverride : defaultMonth;

  const entry = React.useMemo(
    () => breakdown.find((b) => b.month === selectedMonth) ?? null,
    [breakdown, selectedMonth],
  );

  const rankedMembers = React.useMemo(
    () => rankWithTies<MonthlyBestMember>(entry?.top_members ?? []),
    [entry],
  );
  const rankedPractical = React.useMemo(
    () => rankWithTies<MonthlyBestDepartment>(entry?.top_departments.practical ?? []),
    [entry],
  );
  const rankedAdministrative = React.useMemo(
    () => rankWithTies<MonthlyBestDepartment>(entry?.top_departments.administrative ?? []),
    [entry],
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
        <p className="text-ink-2 max-w-[60ch] text-[14px]">{t("hint")}</p>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {sortedSemesters.length > 0 && activeSemester != null && (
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
                {sortedSemesters.map((sem) => (
                  <SelectItem key={sem.id} value={String(sem.hijri_code)}>
                    <span className="flex items-center gap-2">
                      <span className="tabular">{sem.hijri_code}</span>
                      {sem.is_current && (
                        <Badge variant="outline" className="text-ink-2 px-1.5 py-0 text-[11px]">
                          {t("current")}
                        </Badge>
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
        <EmptyLine>
          {monthlyQuery.error instanceof Error ? monthlyQuery.error.message : t("loadFailed")}
        </EmptyLine>
      ) : months.length === 0 || !entry ? (
        <EmptyLine>{t("noMonths")}</EmptyLine>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="flex flex-col gap-3">
            <SectionHead title={t("topMembers")} count={rankedMembers.length} />
            {rankedMembers.length === 0 ? (
              <EmptyLine>{t("noMemberPoints")}</EmptyLine>
            ) : (
              <ol className="bg-card ring-rule overflow-hidden rounded-xl ring-1">
                {rankedMembers.map((row) => {
                  const fullMember = memberById.get(row.member_id);
                  const primaryName = fullMember?.name || row.member_name;
                  const metaParts: string[] = [];
                  if (fullMember?.name && row.member_name && row.member_name !== fullMember.name) {
                    metaParts.push(row.member_name);
                  }
                  if (fullMember?.uni_id) {
                    metaParts.push(fullMember.uni_id);
                  }
                  return (
                    <RankListRow
                      key={row.member_id}
                      rank={row.rank}
                      primary={primaryName}
                      secondary={metaParts.length > 0 ? metaParts.join(" · ") : null}
                      pointsLabel={t("pointsCount", { points: row.total_points ?? 0 })}
                    />
                  );
                })}
              </ol>
            )}
          </section>

          <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-3">
              <SectionHead title={t("practicalDepartments")} count={rankedPractical.length} />
              {rankedPractical.length === 0 ? (
                <EmptyLine>{t("noDepartmentPoints")}</EmptyLine>
              ) : (
                <ol className="bg-card ring-rule overflow-hidden rounded-xl ring-1">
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
                        secondary={secondary}
                        pointsLabel={t("pointsCount", { points: dept.total_points ?? 0 })}
                      />
                    );
                  })}
                </ol>
              )}
            </section>

            <section className="flex flex-col gap-3">
              <SectionHead
                title={t("administrativeDepartments")}
                count={rankedAdministrative.length}
              />
              {rankedAdministrative.length === 0 ? (
                <EmptyLine>{t("noDepartmentPoints")}</EmptyLine>
              ) : (
                <ol className="bg-card ring-rule overflow-hidden rounded-xl ring-1">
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
                        secondary={secondary}
                        pointsLabel={t("pointsCount", { points: dept.total_points ?? 0 })}
                      />
                    );
                  })}
                </ol>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

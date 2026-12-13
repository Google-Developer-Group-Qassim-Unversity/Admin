"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Building2, CalendarDays, EyeOff, User, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FilterBar } from "@/components/filter-bar";
import { EmptyLine, Plate } from "@/components/najdi";
import type { ActionWithUsage, BonusSummary, Department, Event } from "@/lib/api-types";
import { useFormatters, useListFormat } from "@/lib/format";
import { cn } from "@/lib/utils";

type Kind = "all" | "department" | "member" | "linked";

/** Logged this long after the day it is for, a row says when it was logged too. */
const LATE_MS = 2 * 86_400_000;

export interface LogLookups {
  departments: Department[];
  events: Pick<Event, "id" | "name">[];
  actions: ActionWithUsage[];
}

export type LogRowData = ReturnType<typeof useLogRows>[number];

/** Each bonus with its department names, member count, reasons and event name, and the text search runs over. */
export function useLogRows(bonuses: BonusSummary[], lookups: LogLookups) {
  const locale = useLocale();
  const names = React.useMemo(() => {
    const departments = new Map(lookups.departments.map((d) => [d.id, locale === "ar" ? d.ar_name || d.name : d.name || d.ar_name]));
    const events = new Map(lookups.events.map((e) => [e.id, e.name]));
    const actions = new Map(
      lookups.actions.map((a) => [a.id, locale === "ar" ? a.ar_action_name || a.action_name : a.action_name || a.ar_action_name]),
    );
    return { departments, events, actions };
  }, [lookups, locale]);

  return React.useMemo(
    () =>
      bonuses.map((bonus) => {
        const departmentIds = [...new Set(bonus.grants.flatMap((g) => g.department_ids))];
        const memberCount = new Set(bonus.grants.flatMap((g) => g.member_ids)).size;
        const reasons = [
          ...new Set(
            bonus.grants
              .map((g) => (g.source_action_id !== null ? names.actions.get(g.source_action_id) : null) ?? (locale === "ar" ? g.label_ar : g.label_en) ?? g.label_ar)
              .filter((r): r is string => !!r && r !== bonus.title),
          ),
        ];
        const departments = departmentIds.map((id) => names.departments.get(id) ?? `#${id}`);
        const event = bonus.event_id !== null ? names.events.get(bonus.event_id) ?? `#${bonus.event_id}` : null;
        const haystack = [bonus.title, event, ...departments, ...reasons].join(" ").toLowerCase();
        return { bonus, departments, memberCount, reasons, event, haystack };
      }),
    [bonuses, names, locale],
  );
}

/**
 * Every bonus, newest day first, grouped by month: what it was for, who got
 * it, how much, and its event when it has one. A row opens it in the sheet.
 */
export function PointsLog({
  bonuses,
  lookups,
  onOpen,
  onGive,
}: {
  bonuses: BonusSummary[];
  lookups: LogLookups;
  onOpen: (id: string) => void;
  onGive: () => void;
}) {
  const t = useTranslations("pointsLog");
  const fmt = useFormatters();
  const [search, setSearch] = React.useState("");
  const [kind, setKind] = React.useState<Kind>("all");

  // Newest day first, whatever order they come in, so each month is one group.
  const sorted = React.useMemo(
    () => [...bonuses].sort((a, b) => b.given_at.localeCompare(a.given_at) || b.created_at.localeCompare(a.created_at)),
    [bonuses],
  );
  const rows = useLogRows(sorted, lookups);

  const q = search.trim().toLowerCase();
  const shown = rows.filter(
    (row) =>
      (!q || row.haystack.includes(q)) &&
      (kind === "all" ||
        (kind === "department" && row.departments.length > 0) ||
        (kind === "member" && row.memberCount > 0) ||
        (kind === "linked" && row.bonus.event_id !== null)),
  );

  const months: { label: string; rows: typeof shown }[] = [];
  for (const row of shown) {
    const label = fmt.custom(row.bonus.given_at, { month: "long", year: "numeric" });
    if (months.at(-1)?.label !== label) months.push({ label, rows: [] });
    months.at(-1)!.rows.push(row);
  }

  const kinds: Kind[] = ["all", "department", "member", "linked"];
  const kindLabel: Record<Kind, string> = { all: t("all"), department: t("departments"), member: t("members"), linked: t("linked") };

  if (bonuses.length === 0) {
    return (
      <section className="panel">
        <EmptyLine action={<Button onClick={onGive}>{t("emptyAction")}</Button>}>{t("emptyTitle")}</EmptyLine>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <FilterBar search={search} onSearchChange={setSearch} searchPlaceholder={t("search")}>
        <div role="group" aria-label={t("filters")} className="flex flex-wrap gap-1.5">
          {kinds.map((k) => (
            <Button key={k} type="button" size="sm" variant={kind === k ? "default" : "outline"} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {kindLabel[k]}
            </Button>
          ))}
        </div>
      </FilterBar>

      {shown.length === 0 ? (
        <section className="panel">
          <EmptyLine>{t("noMatch")}</EmptyLine>
        </section>
      ) : (
        months.map((month) => (
          <section key={month.label} className="panel flex flex-col" aria-label={month.label}>
            <h2 className="text-ink-2 border-rule border-b pb-2 text-[13px] font-bold">{month.label}</h2>
            <ul className="flex flex-col">
              {month.rows.map((row) => (
                <LogRow key={row.bonus.id} row={row} onOpen={onOpen} />
              ))}
            </ul>
          </section>
        ))
      )}
      <p className="text-ink-2 text-center text-[13px]">{t("attendanceNote")}</p>
    </div>
  );
}

/** One bonus. `hideEvent` on an event's own page, where its event tag says nothing new. */
export function LogRow({ row, onOpen, hideEvent = false }: { row: LogRowData; onOpen: (id: string) => void; hideEvent?: boolean }) {
  const t = useTranslations("pointsLog");
  const list = useListFormat();
  const fmt = useFormatters();
  const { bonus, departments, memberCount, reasons, event } = row;
  const recipients = departments.length + memberCount;
  const total = bonus.grants.reduce((sum, g) => sum + g.points * (g.member_ids.length + g.department_ids.length), 0);
  const single = bonus.grants.length === 1 ? bonus.grants[0].points : null;
  const amount = single ?? total;
  const late = Date.parse(bonus.created_at) - Date.parse(bonus.given_at) > LATE_MS;
  const who = [
    departments.length > 2
      ? t("andMore", { names: list(departments.slice(0, 2)), count: departments.length - 2 })
      : departments.length
        ? list(departments)
        : null,
    memberCount ? t("memberCount", { count: memberCount }) : null,
  ].filter(Boolean);

  return (
    <li className="border-rule flex min-h-16 items-center gap-3 border-b py-2 last:border-b-0">
      <Plate
        tone={amount < 0 ? "madder" : "green"}
        size="sm"
        icon={departments.length && memberCount ? Users : departments.length ? Building2 : User}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <button
          type="button"
          onClick={() => onOpen(bonus.id)}
          className="text-start text-[15px] font-bold hover:underline"
          aria-label={t("open", { title: bonus.title })}
        >
          <bdi>{bonus.title}</bdi>
        </button>
        <div className="text-ink-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          {who.length ? <bdi>{who.join(" · ")}</bdi> : null}
          {reasons.map((reason) => (
            <Badge key={reason} variant="secondary">
              <bdi>{reason}</bdi>
            </Badge>
          ))}
          {event && bonus.event_id !== null && !hideEvent ? (
            <Badge asChild variant="indigo">
              <Link href={`/events/${bonus.event_id}/points`}>
                <CalendarDays />
                <bdi>{event}</bdi>
              </Link>
            </Badge>
          ) : null}
          {!bonus.is_public ? (
            <Badge variant="outline">
              <EyeOff />
              {t("hidden")}
            </Badge>
          ) : null}
          <span>
            {t("dated", { date: fmt.custom(bonus.given_at, { day: "numeric", month: "long" }) })}
            {late ? ` · ${t("logged", { date: fmt.custom(bonus.created_at, { day: "numeric", month: "long" }) })}` : null}
          </span>
        </div>
      </div>
      <span className="flex shrink-0 flex-col items-end">
        <b className={cn("tabular text-lg", amount < 0 ? "text-door-madder-ink" : "text-door-green-ink")} dir="ltr">
          {amount < 0 ? "−" : "+"}
          {fmt.number(Math.abs(amount))}
        </b>
        {recipients > 1 ? <span className="text-ink-3 text-xs">{single !== null ? t("each") : t("total")}</span> : null}
      </span>
    </li>
  );
}

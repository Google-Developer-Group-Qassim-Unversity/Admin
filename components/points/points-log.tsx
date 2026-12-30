"use client";

import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Building2, CalendarDays, EyeOff, User, Users } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { Toggle } from "@/components/ui/toggle";
import { Chip } from "@/components/ui/chip";
import { FilterBar } from "@/components/filter-bar";
import { IconTile } from "@/components/gdg";
import { OPENS_ROW } from "@/components/list-card";
import type { ActionWithUsage, BonusSummary, Department, Event } from "@/lib/api-types";
import { useFormatters, useListFormat } from "@/lib/format";
import { cn, parseUtcDateTime } from "@/lib/utils";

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
}: {
  bonuses: BonusSummary[];
  lookups: LogLookups;
  onOpen: (id: string) => void;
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
      <Card>
        <EmptyState size="page">{t("emptyTitle")}</EmptyState>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Toggle fit label={t("filters")} value={kind} onValueChange={setKind} options={kinds.map((k) => ({ value: k, label: kindLabel[k] }))} />
      <Card as="div" flush>
        <FilterBar inCard search={search} onSearchChange={setSearch} searchPlaceholder={t("search")} />
        {shown.length === 0 ? (
          <EmptyState size="line">{t("noMatch")}</EmptyState>
        ) : (
          months.map((month) => (
            <section key={month.label} aria-label={month.label}>
              <h2 className="bg-surface-2 border-line border-b px-4 py-2 text-[14px] font-bold sm:px-5">{month.label}</h2>
              <ul className="flex flex-col">
                {month.rows.map((row) => (
                  <LogRow key={row.bonus.id} row={row} onOpen={onOpen} />
                ))}
              </ul>
            </section>
          ))
        )}
      </Card>
      <p className="text-ink-2 text-[14px]">{t("attendanceNote")}</p>
    </div>
  );
}

/** One bonus. Anywhere on it opens it, but its event's tag. `hideEvent` on an event's own page, where its event tag says nothing new. */
export function LogRow({ row, onOpen, hideEvent = false }: { row: LogRowData; onOpen: (id: string) => void; hideEvent?: boolean }) {
  const t = useTranslations("pointsLog");
  const list = useListFormat();
  const fmt = useFormatters();
  const { bonus, departments, memberCount, reasons, event } = row;
  const recipients = departments.length + memberCount;
  const total = bonus.grants.reduce((sum, g) => sum + g.points * (g.member_ids.length + g.department_ids.length), 0);
  const single = bonus.grants.length === 1 ? bonus.grants[0].points : null;
  const amount = single ?? total;
  const late = parseUtcDateTime(bonus.created_at).getTime() - Date.parse(bonus.given_at) > LATE_MS;
  const who = [
    departments.length > 2
      ? t("andMore", { names: list(departments.slice(0, 2)), count: departments.length - 2 })
      : departments.length
        ? list(departments)
        : null,
    memberCount ? t("memberCount", { count: memberCount }) : null,
  ].filter(Boolean);

  return (
    <li className="group border-line has-[[data-open]:hover]:bg-surface-2 relative flex min-h-16 items-center gap-3 border-b px-4 py-2.5 transition-colors sm:px-5">
      <IconTile
        tone={amount < 0 ? "red" : "green"}
        size="sm"
        icon={departments.length && memberCount ? Users : departments.length ? Building2 : User}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <button
          type="button"
          data-open=""
          aria-haspopup="dialog"
          onClick={() => onOpen(bonus.id)}
          className={OPENS_ROW}
          aria-label={t("open", { title: bonus.title })}
        >
          <bdi>{bonus.title}</bdi>
        </button>
        <div className="text-ink-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          {who.length ? <bdi>{who.join(" · ")}</bdi> : null}
          {reasons.map((reason) => (
            <Chip key={reason} className="max-w-full">
              <bdi className="truncate">{reason}</bdi>
            </Chip>
          ))}
          {event && bonus.event_id !== null && !hideEvent ? (
            <Chip tone="blue" asChild className="relative z-1 max-w-full">
              <Link href={`/events/${bonus.event_id}/points`}>
                <CalendarDays />
                <bdi className="truncate">{event}</bdi>
              </Link>
            </Chip>
          ) : null}
          {!bonus.is_public ? (
            <Chip tone="outline">
              <EyeOff />
              {t("hidden")}
            </Chip>
          ) : null}
          <span>
            {t("dated", { date: fmt.custom(bonus.given_at, { day: "numeric", month: "long" }) })}
            {late ? ` · ${t("logged", { date: fmt.custom(parseUtcDateTime(bonus.created_at), { day: "numeric", month: "long" }) })}` : null}
          </span>
        </div>
      </div>
      <span className="flex shrink-0 flex-col items-end">
        <b className={cn("tabular text-lg", amount < 0 ? "text-red-ink" : "text-green-ink")} dir="ltr">
          {amount < 0 ? "−" : "+"}
          {fmt.number(Math.abs(amount))}
        </b>
        {recipients > 1 ? <span className="text-ink-3 text-xs">{single !== null ? t("each") : t("total")}</span> : null}
      </span>
    </li>
  );
}

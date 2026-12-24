"use client";

import * as React from "react";
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Hourglass, Info, Lock } from "lucide-react";

import { useDepartmentName, useFormatDateRange } from "@/components/pipeline/shared";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePipelineCalendar } from "@/hooks/use-pipeline";
import { DEPARTMENT_ICON_COMPONENTS } from "@/lib/department-icons";
import { cn } from "@/lib/utils";
import type { CalendarDay } from "@/lib/pipeline-types";
import { intlLocale } from "@/lib/format";

const ISO = "yyyy-MM-dd";
/** What a day looks like: whose event is on it matters more than how far that event has come. */
type DayLook = "open" | "mine" | "taken" | "banned" | "locked";
const LOOK: Record<DayLook, { cell: string; dot: string }> = {
  open: { cell: "bg-card text-foreground shadow-[inset_0_0_0_1.5px_var(--line-strong)]", dot: "bg-card shadow-[inset_0_0_0_1.5px_var(--line-strong)]" },
  mine: { cell: "bg-yellow text-pill-ink", dot: "bg-yellow" },
  taken: { cell: "bg-[var(--block-blue)] text-foreground", dot: "bg-[var(--block-blue)]" },
  banned: { cell: "bg-surface-2 text-ink-3 border-line-strong border border-dashed", dot: "bg-surface-2 border-line-strong border border-dashed" },
  locked: { cell: "text-ink-3", dot: "bg-surface-2" },
};

/**
 * A month of the booking calendar, as a grid of days: white can be booked,
 * yellow has one of the reader's own events, blue someone else's, and a dashed
 * one with a lock is closed. An event always shows over the closing: a day can
 * be closed after an event is already on it. Today is ringed and picked days turn solid.
 *
 * What a tap means (days to close, a range to book, why a day is
 * taken) is the parent's business: `onDayClick`, `isSelectable`.
 * `flash` briefly paints those days red, to refuse a tap (each new `n`
 * flashes again). `range` marks the two ends of a picked range; `toolbar` sits at the trailing
 * end of the month header. A wide calendar names the department or the closing
 * reason on the day; a narrow one shows an icon in its place.
 */
export function BookingCalendar({
  selected,
  range,
  flash,
  onDayClick,
  isSelectable,
  toolbar,
  showNotes = true,
  ownIds,
  className,
}: {
  selected?: Set<string>;
  range?: { start: string | null; end: string | null };
  flash?: { days: string[]; n: number } | null;
  /** `days` is every day loaded for this month's grid, by date. */
  onDayClick?: (day: CalendarDay, days: ReadonlyMap<string, CalendarDay>) => void;
  isSelectable?: (day: CalendarDay) => boolean;
  toolbar?: React.ReactNode;
  /** The first-bookable line and the list of closed days under the legend. */
  showNotes?: boolean;
  /** The reader's own departments: their events stand out. */
  ownIds?: ReadonlySet<number>;
  className?: string;
}) {
  const t = useTranslations("pipeline.calendar");
  const locale = useLocale();
  const departmentName = useDepartmentName();
  // Opens on the month of the first bookable day: today and the next three are too soon (LOCKOUT_DAYS in the Backend).
  const [month, setMonth] = React.useState(() => startOfMonth(addDays(new Date(), 4)));

  const gridStart = startOfWeek(startOfMonth(month));
  const gridEnd = endOfWeek(endOfMonth(month));
  const { data, isPending, error } = usePipelineCalendar(format(gridStart, ISO), format(gridEnd, ISO));

  const byDate = React.useMemo(() => new Map((data?.days ?? []).map((d) => [d.date, d])), [data]);

  const grid = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!flash || !grid.current) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A painted layer, not background-color: picked days hold their fill with !important.
    const red = { backgroundImage: "linear-gradient(var(--red), var(--red))", color: "var(--on-inverse)" };
    const frames = still
      ? [red, red, {}]
      : [
          { ...red, transform: "translateX(0)" },
          { transform: "translateX(-3px)", offset: 0.15 },
          { transform: "translateX(3px)", offset: 0.3 },
          { ...red, transform: "translateX(0)", offset: 0.5 },
          {},
        ];
    for (const date of flash.days) {
      grid.current.querySelector<HTMLElement>(`[data-date="${date}"]`)?.animate(frames, { duration: 700, easing: "ease-out" });
    }
  }, [flash]);
  const weekdays = React.useMemo(() => {
    const short = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short" });
    const narrow = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "narrow" });
    return Array.from({ length: 7 }, (_, i) => ({ short: short.format(addDays(gridStart, i)), narrow: narrow.format(addDays(gridStart, i)) }));
  }, [locale, gridStart]);
  const monthLabel = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" }).format(month);
  const dayNumber = React.useMemo(() => new Intl.NumberFormat(intlLocale(locale)), [locale]);
  const longDay = React.useMemo(
    () => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
    [locale],
  );

  const cells: Date[] = [];
  for (let day = gridStart; day <= gridEnd; day = addDays(day, 1)) cells.push(day);

  const closed = groupBlocks((data?.days ?? []).filter((d) => d.status === "banned" && isSameMonth(parseISO(d.date), month)));

  return (
    <div className={cn("@container flex flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex flex-1 items-center gap-1">
          <Button variant="ghost" size="icon" className="ms-auto" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label={t("previous")}>
            <ChevronLeft className="size-5 rtl:-scale-x-100" />
          </Button>
          <h3 className="order-first min-w-36 text-start text-[17px] leading-relaxed font-extrabold" aria-live="polite">
            {monthLabel}
          </h3>
          <Button variant="ghost" size="icon" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label={t("next")}>
            <ChevronRight className="size-5 rtl:-scale-x-100" />
          </Button>
        </div>
        {toolbar ? <div className="ms-auto flex flex-wrap items-center gap-2">{toolbar}</div> : null}
      </div>

      {error ? <p className="text-red-ink text-sm">{error.message}</p> : null}

      <div ref={grid}>
        <div className="grid grid-cols-7 gap-1.5 pb-1.5" aria-hidden="true">
          {weekdays.map((w) => (
            <span key={w.short} className="text-ink-2 text-center text-xs font-bold">
              <span className="@xl:hidden">{w.narrow}</span>
              <span className="hidden @xl:inline">{w.short}</span>
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell) => {
            const iso = format(cell, ISO);
            const day = byDate.get(iso);
            if (!isSameMonth(cell, month)) return <span key={iso} aria-hidden="true" className="h-12 @xl:h-[84px]" />;
            if (isPending || !day) return <Skeleton key={iso} className="h-12 rounded-[14px] @xl:h-[84px]" />;
            const clickable = !!onDayClick && (isSelectable ? isSelectable(day) : true);
            const isSelected = selected?.has(iso) ?? false;
            const isEnd = isSelected && !!range && (range.start === iso || range.end === iso);
            const first = day.requests?.[0];
            const look: DayLook = first ? ((day.requests ?? []).some((r) => ownIds?.has(r.department.id)) ? "mine" : "taken") : day.status === "banned" || day.status === "locked" ? day.status : "open";
            const label =
              first
                ? `${first.title || departmentName(first.department)}${day.requests && day.requests.length > 1 ? ` +${day.requests.length - 1}` : ""}`
                : day.status === "banned" && day.reason
                  ? day.reason
                  : isSelected
                    ? t("yourPick")
                    : null;
            const Icon =
              day.status === "held" ? Hourglass : first ? DEPARTMENT_ICON_COMPONENTS[first.department.icon] : null;
            const previous = byDate.get(format(addDays(cell, -1), ISO));
            // Name a closure once per week or when a new block starts.
            // Every day keeps the full reason in its accessible label.
            const showLabel = look !== "banned" || cell.getDay() === 0 || cell.getDate() === 1
              || previous?.status !== "banned" || previous.block_id !== day.block_id || previous.reason !== day.reason;
            const words = [
              longDay.format(new Date(`${iso}T00:00:00Z`)),
              t(`status.${day.status}`),
              day.reason,
              day.blocked_by ? t("closedBy", { name: day.blocked_by.name }) : null,
              first ? departmentName(first.department) : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <button
                key={iso}
                type="button"
                data-date={iso}
                disabled={!clickable}
                aria-pressed={onDayClick ? isSelected : undefined}
                aria-label={words}
                title={words}
                onClick={() => onDayClick?.(day, byDate)}
                className={cn(
                  "relative flex h-12 flex-col items-center justify-center gap-0.5 rounded-[14px] text-[15px] transition-[background-color,filter,transform] duration-150 outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring @xl:h-[84px] @xl:items-start @xl:justify-between @xl:px-2 @xl:pt-1.5 @xl:pb-1.5",
                  LOOK[look].cell,
                  clickable ? "cursor-pointer active:scale-[.97]" : "cursor-default",
                  clickable && day.status === "open" && !isSelected && "hover:bg-surface-2",
                  clickable && look !== "open" && look !== "locked" && "hover:brightness-95 dark:hover:brightness-110",
                  isSelected && "bg-primary! text-primary-foreground! shadow-none!",
                  day.date === data?.today && !isSelected && "shadow-[inset_0_0_0_2px_var(--foreground)]!",
                )}
              >
                <b className={cn("tabular leading-none", day.status === "locked" ? "font-normal" : "font-bold")}>
                  {dayNumber.format(cell.getDate())}
                </b>
                {label && showLabel ? (
                  <small className="max-w-full line-clamp-2 text-start text-[12.5px] leading-snug font-medium @max-xl:hidden"><bdi>{label}</bdi></small>
                ) : null}
                {day.status === "banned" ? (
                  <Lock className={cn("size-3.5 @xl:absolute @xl:end-2 @xl:top-2", first && "@max-xl:hidden")} strokeWidth={2.4} aria-hidden="true" />
                ) : null}
                {Icon ? <Icon className="size-3.5 @xl:hidden" strokeWidth={2.2} aria-hidden="true" /> : null}
                {isEnd ? (
                  <i aria-hidden="true" className="bg-primary-foreground absolute bottom-1.5 h-0.5 w-3.5 rounded-full @xl:end-2" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="text-ink-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px]">
        {(ownIds?.size ? (["open", "mine", "taken", "banned"] as const) : (["open", "taken", "banned"] as const)).map((look) => (
          <li key={look} className="inline-flex items-center gap-1.5">
            <span className={cn("inline-grid size-[18px] place-items-center rounded-[5px]", LOOK[look].dot)} aria-hidden="true">
              {look === "banned" ? <Lock className="size-2.5" strokeWidth={3} /> : null}
            </span>
            {t(`look.${look}`)}
          </li>
        ))}
        {onDayClick && selected ? (
          <li className="inline-flex items-center gap-1.5">
            <span className="bg-primary inline-block size-[18px] rounded-[5px]" aria-hidden="true" />
            {t("yourPick")}
          </li>
        ) : null}
      </ul>

      {showNotes && data ? (
        <div className="text-ink-2 flex flex-col gap-1 text-[13px]">
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {t("firstBookable", {
              date: new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", timeZone: "UTC" }).format(
                new Date(`${data.first_bookable_date}T00:00:00Z`),
              ),
            })}
          </p>
          {closed.length ? (
            <ul className="flex flex-col gap-1.5 ps-6">
              {closed.map((block) => (
                <ClosedBlockLine key={block.id} block={block} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Days Logistics closed together: the block's days (this month's), why, and who closed them. */
interface ClosedBlock {
  id: string;
  days: string[];
  reason: string | null;
  blockedBy: string | null;
}

function groupBlocks(days: CalendarDay[]): ClosedBlock[] {
  const blocks = new Map<string, ClosedBlock>();
  for (const day of days) {
    const id = day.block_id ?? day.date;
    const block = blocks.get(id) ?? { id, days: [], reason: day.reason, blockedBy: day.blocked_by?.name ?? null };
    block.days.push(day.date);
    blocks.set(id, block);
  }
  return [...blocks.values()];
}

/** Consecutive days as one range: ["2026-03-01", "2026-03-02", "2026-03-05"] -> [[01, 02], [05, 05]]. */
function runs(days: string[]): [string, string][] {
  const out: [string, string][] = [];
  for (const day of [...days].sort()) {
    const last = out.at(-1);
    if (last && format(addDays(parseISO(last[1]), 1), ISO) === day) last[1] = day;
    else out.push([day, day]);
  }
  return out;
}

function ClosedBlockLine({ block }: { block: ClosedBlock }) {
  const t = useTranslations("pipeline.calendar");
  const locale = useLocale();
  const formatRange = useFormatDateRange();
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-red-ink tabular font-bold">
        {runs(block.days)
          .map(([start, end]) => formatRange(start, end))
          .join(locale === "ar" ? "، " : ", ")}
      </span>
      <span>
        {block.reason ? <bdi>{block.reason}</bdi> : t("status.banned")}
        {block.blockedBy ? (
          <>
            {" · "}
            {t("closedBy", { name: block.blockedBy })}
          </>
        ) : null}
      </span>
    </li>
  );
}

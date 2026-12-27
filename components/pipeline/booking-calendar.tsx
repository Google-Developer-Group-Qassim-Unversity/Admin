"use client";

import * as React from "react";
import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Hourglass, Lock } from "lucide-react";

import { useDepartmentName } from "@/components/pipeline/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { IconButton } from "@/components/ui/icon-button";
import { usePipelineCalendar } from "@/hooks/use-pipeline";
import { DEPARTMENT_ICON_COMPONENTS } from "@/lib/department-icons";
import { cn } from "@/lib/utils";
import type { CalendarDay } from "@/lib/pipeline-types";
import { intlLocale } from "@/lib/format";

const ISO = "yyyy-MM-dd";
/** What a day looks like: whose event is on it matters more than how far that event has come. */
type DayLook = "open" | "mine" | "taken" | "banned" | "locked" | "past";
const LOOK: Record<DayLook, { cell: string; dot: string }> = {
  open: { cell: "bg-card text-foreground shadow-[inset_0_0_0_1.5px_var(--line-strong)]", dot: "bg-card shadow-[inset_0_0_0_1.5px_var(--line-strong)]" },
  mine: { cell: "bg-yellow text-pill-ink", dot: "bg-yellow" },
  taken: { cell: "bg-blue-soft text-blue-ink", dot: "bg-blue-soft" },
  banned: { cell: "bg-surface-2 text-ink-3 border-line-strong border border-dashed", dot: "bg-surface-2 border-line-strong border border-dashed" },
  locked: { cell: "bg-surface-2 text-ink-3", dot: "bg-surface-2" },
  past: { cell: "text-ink-3", dot: "" },
};
/** Five weeks fit a screen; each step moves four, so one week always stays in sight. */
const WEEKS = 5;
const STEP = 28;

/**
 * The booking calendar: five weeks from this one, so it never opens on days that
 * have passed. White can be booked, yellow has one of the reader's own events, blue
 * someone else's, grey is too soon, and a dashed one with a lock is closed. An event
 * always shows over the closing: a day can be closed after an event is already on
 * it. Today is ringed and picked days turn solid.
 *
 * What a tap means is the parent's business: `onDayClick`, `isSelectable`.
 * `flash` briefly paints those days red, to refuse a tap (each new `n` flashes
 * again). A wide calendar names the event or the closing reason on the day; a
 * narrow one shows an icon in its place.
 */
export function BookingCalendar({
  selected,
  looking,
  flash,
  onDayClick,
  isSelectable,
  notes,
  asked,
  ownIds,
  openOn,
  past = false,
  className,
}: {
  selected?: ReadonlySet<string>;
  /** The day the page is telling about, without picking it. */
  looking?: string | null;
  flash?: { days: string[]; n: number } | null;
  /** `days` is every day loaded for these weeks, by date. */
  onDayClick?: (day: CalendarDay, days: ReadonlyMap<string, CalendarDay>) => void;
  isSelectable?: (day: CalendarDay) => boolean;
  /** A word to write on a day that has nothing else on it. */
  notes?: ReadonlyMap<string, string>;
  /** Days someone asks for, marked with a red dot. */
  asked?: ReadonlySet<string>;
  /** The reader's own departments: their events stand out. */
  ownIds?: ReadonlySet<number>;
  /** A day to have in sight, instead of this week. The calendar goes to it whenever it changes. */
  openOn?: string;
  /** May go back to weeks that have passed. */
  past?: boolean;
  className?: string;
}) {
  const t = useTranslations("pipeline.calendar");
  const locale = useLocale();
  const departmentName = useDepartmentName();
  const thisWeek = startOfWeek(new Date());
  const startFor = (date: string) => {
    const steps = Math.floor(differenceInCalendarDays(parseISO(date), thisWeek) / STEP);
    return addDays(thisWeek, (past ? steps : Math.max(0, steps)) * STEP);
  };
  const [start, setStart] = React.useState(() => (openOn ? startFor(openOn) : thisWeek));
  const [shown, setShown] = React.useState(openOn);
  if (openOn !== shown) {
    setShown(openOn);
    const at = openOn ? differenceInCalendarDays(parseISO(openOn), start) : 0;
    if (openOn && (at < 0 || at >= WEEKS * 7)) setStart(startFor(openOn));
  }
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(start, i));
  const end = cells[cells.length - 1];
  const { data, isPending, error } = usePipelineCalendar(format(start, ISO), format(end, ISO));
  const today = data?.today ?? format(new Date(), ISO);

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
    const long = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long" });
    const narrow = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "narrow" });
    return Array.from({ length: 7 }, (_, i) => ({ long: long.format(addDays(start, i)), narrow: narrow.format(addDays(start, i)) }));
  }, [locale, start]);
  const span = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" }).formatRange(start, end);
  const monthName = React.useMemo(() => new Intl.DateTimeFormat(intlLocale(locale), { month: "long" }), [locale]);
  const dayNumber = React.useMemo(() => new Intl.NumberFormat(intlLocale(locale)), [locale]);
  const longDay = React.useMemo(
    () => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
    [locale],
  );

  return (
    <div className={cn("@container flex flex-col gap-3", className)}>
      <div className="flex items-center gap-1">
        <h2 className="flex-1 text-start text-[18px] leading-relaxed font-extrabold" aria-live="polite">
          {span}
        </h2>
        <IconButton label={t("previous")} disabled={!past && start <= thisWeek} onClick={() => setStart((d) => addDays(d, -STEP))}>
          <ChevronLeft className="size-5 rtl:-scale-x-100" />
        </IconButton>
        <IconButton label={t("next")} onClick={() => setStart((d) => addDays(d, STEP))}>
          <ChevronRight className="size-5 rtl:-scale-x-100" />
        </IconButton>
      </div>

      {error ? <p className="text-red-ink text-sm">{error.message}</p> : null}

      <div ref={grid}>
        <div className="grid grid-cols-7 gap-1.5 pb-1.5" aria-hidden="true">
          {weekdays.map((w) => (
            <span key={w.long} className="text-ink-2 text-center text-xs font-bold">
              <span className="@xl:hidden">{w.narrow}</span>
              <span className="hidden @xl:inline">{w.long}</span>
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {cells.map((cell, i) => {
            const iso = format(cell, ISO);
            const day = byDate.get(iso);
            if (isPending || !day) return <Skeleton key={iso} className="h-[50px] rounded-[14px] @xl:h-[84px]" />;
            const clickable = !!onDayClick && (isSelectable ? isSelectable(day) : true);
            const isSelected = selected?.has(iso) ?? false;
            const first = day.requests?.[0];
            const look: DayLook = first ? ((day.requests ?? []).some((r) => ownIds?.has(r.department.id)) ? "mine" : "taken") : iso < today ? "past" : day.status === "banned" || day.status === "locked" ? day.status : "open";
            const label =
              first
                ? `${first.title || departmentName(first.department)}${day.requests && day.requests.length > 1 ? ` +${day.requests.length - 1}` : ""}`
                : day.status === "banned" && day.reason
                  ? day.reason
                  : (notes?.get(iso) ?? null);
            const Icon =
              day.status === "held" ? Hourglass : first ? DEPARTMENT_ICON_COMPONENTS[first.department.icon] : null;
            const previous = byDate.get(format(addDays(cell, -1), ISO));
            // Name a closure once per week or when a new block starts.
            // Every day keeps the full reason in its accessible label.
            const showLabel = look !== "banned" || cell.getDay() === 0 || cell.getDate() === 1
              || previous?.status !== "banned" || previous.block_id !== day.block_id || previous.reason !== day.reason;
            const words = [
              longDay.format(new Date(`${iso}T00:00:00Z`)),
              iso === today ? t("today") : null,
              t(look === "past" ? "status.past" : `status.${day.status}`),
              day.reason,
              day.blocked_by ? t("closedBy", { name: day.blocked_by.name }) : null,
              first ? departmentName(first.department) : (notes?.get(iso) ?? null),
              asked?.has(iso) ? t("asked") : null,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <button
                key={iso}
                type="button"
                data-date={iso}
                disabled={!clickable}
                aria-pressed={onDayClick ? isSelected || looking === iso : undefined}
                aria-label={words}
                title={words}
                onClick={() => onDayClick?.(day, byDate)}
                className={cn(
                  "relative flex h-[50px] flex-col items-center justify-center gap-0.5 rounded-[14px] text-[15px] transition-[background-color,box-shadow,filter,transform] duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring @xl:h-[84px] @xl:items-start @xl:justify-between @xl:px-2 @xl:pt-1.5 @xl:pb-1.5",
                  LOOK[look].cell,
                  clickable ? "cursor-pointer active:scale-[.97]" : "cursor-default",
                  clickable && look === "open" && "hover:shadow-[inset_0_0_0_2px_var(--blue)]",
                  clickable && look !== "open" && "hover:shadow-[inset_0_0_0_2px_var(--field-line)]",
                  isSelected && "bg-primary! text-primary-foreground! shadow-none!",
                  looking === iso && !isSelected && "shadow-[inset_0_0_0_2.5px_var(--foreground)]!",
                )}
              >
                <b className={cn("tabular flex items-baseline leading-none @max-xl:flex-col @max-xl:items-center @xl:gap-1.5", look === "past" ? "font-normal" : "font-bold")}>
                  {dayNumber.format(cell.getDate())}
                  {iso === today ? (
                    <span className={cn("text-[10px] @xl:text-[12.5px]", !isSelected && "text-blue-ink")}>{t("today")}</span>
                  ) : i === 0 || cell.getDate() === 1 ? <span className="text-[10px] @xl:text-[12.5px]">{monthName.format(cell)}</span> : null}
                </b>
                {label && showLabel ? (
                  <small className="max-w-full line-clamp-2 text-start text-[12.5px] leading-snug font-medium @max-xl:hidden"><bdi>{label}</bdi></small>
                ) : null}
                {day.status === "banned" ? (
                  <Lock className={cn("size-3.5 @xl:absolute @xl:end-2 @xl:top-2", first && "@max-xl:hidden")} strokeWidth={2.4} aria-hidden="true" />
                ) : null}
                {!first && notes?.has(iso) ? <Hourglass className={cn("size-3.5 @xl:hidden", day.status === "banned" && "hidden")} strokeWidth={2.2} aria-hidden="true" /> : null}
                {Icon ? <Icon className="size-3.5 @xl:hidden" strokeWidth={2.2} aria-hidden="true" /> : null}
                {asked?.has(iso) ? <i aria-hidden="true" className="bg-red absolute end-2 top-2 size-2.5 rounded-full" /> : null}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="text-ink-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
        {(ownIds?.size ? (["open", "mine", "taken", "banned", "locked"] as const) : (["open", "taken", "banned", "locked"] as const)).map((look) => (
          <li key={look} className="inline-flex items-center gap-1.5">
            <span className={cn("inline-grid size-[18px] place-items-center rounded-[5px]", LOOK[look].dot)} aria-hidden="true">
              {look === "banned" ? <Lock className="size-2.5" strokeWidth={3} /> : null}
            </span>
            {t(`look.${look}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}

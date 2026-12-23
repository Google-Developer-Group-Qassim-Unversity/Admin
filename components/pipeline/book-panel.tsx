"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { useTranslations } from "next-intl";
import { CalendarCheck, X } from "lucide-react";
import { toast } from "sonner";

import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { useBookOver } from "@/components/pipeline/override-dialog";
import { BehalfNote } from "@/components/pipeline/roles";
import { isBookable, useDepartmentName, useFormatDateRange } from "@/components/pipeline/shared";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/hooks/use-access";
import { useBookRequest } from "@/hooks/use-pipeline";
import { isolate } from "@/lib/format";
import type { CalendarDay, PipelineMe } from "@/lib/pipeline-types";

export const MAX_BOOKING_DAYS = 4;

const ISO = "yyyy-MM-dd";
const shift = (iso: string, by: number) => format(addDays(parseISO(iso), by), ISO);

/**
 * Picks a run of days on the calendar, one tap per day. A tap on a free day
 * adds it (and any days between it and the pick, since a booking is one run);
 * a tap on a picked day drops it and every day after it. A tap that would run
 * past `maxDays` adds nothing: `flash` names the days to flash red and a
 * toast says why. A tap across a day that cannot be picked starts a new run.
 */
export function useRangePicker(maxDays: number | null, isSelectable?: (day: CalendarDay) => boolean) {
  const t = useTranslations("pipeline.book");
  const [start, setStart] = React.useState<string | null>(null);
  const [end, setEnd] = React.useState<string | null>(null);
  const [flash, setFlash] = React.useState<{ days: string[]; n: number } | null>(null);

  const selected = React.useMemo(() => {
    const days = new Set<string>();
    if (!start || !end) return days;
    for (let d = start; d <= end; d = shift(d, 1)) days.add(d);
    return days;
  }, [start, end]);

  const onDayClick = (day: CalendarDay, days: ReadonlyMap<string, CalendarDay>) => {
    if (!start || !end) {
      setStart(day.date);
      setEnd(day.date);
      return;
    }
    if (selected.has(day.date)) {
      if (day.date === start) {
        // The first day: drop it alone, or clear the pick if it was the only one.
        if (start === end) {
          setStart(null);
          setEnd(null);
        } else {
          setStart(shift(start, 1));
        }
      } else {
        setEnd(shift(day.date, -1));
      }
      return;
    }
    const [from, to] = day.date < start ? [day.date, end] : [start, day.date];
    if (maxDays !== null && differenceInCalendarDays(parseISO(to), parseISO(from)) + 1 > maxDays) {
      setFlash((f) => ({ days: [...selected, day.date], n: (f?.n ?? 0) + 1 }));
      toast.error(t("limit", { max: maxDays }), { id: "booking-limit" });
      return;
    }
    for (let d = from; d <= to; d = shift(d, 1)) {
      const between = days.get(d);
      if (!between || (isSelectable && !isSelectable(between))) {
        setStart(day.date);
        setEnd(day.date);
        return;
      }
    }
    setStart(from);
    setEnd(to);
  };

  const reset = () => {
    setStart(null);
    setEnd(null);
  };

  return { start, end, selected, flash, onDayClick, reset };
}

/** "2 days" in the reader's language. */
function useDayCount() {
  const t = useTranslations("pipeline.book");
  return (start: string, end: string) => t("days", { count: differenceInCalendarDays(parseISO(end), parseISO(start)) + 1 });
}

/**
 * Booking mode: tap each day, say which department, book.
 * The days are held for 24 hours while the request is filled in. On a phone the
 * summary and the yellow Book button ride in a bar above the bottom navigation.
 */
export function BookPanel({ me, onDone, ownIds }: { me: PipelineMe; onDone: () => void; ownIds?: ReadonlySet<number> }) {
  const t = useTranslations("pipeline.book");
  const router = useRouter();
  const departmentName = useDepartmentName();
  const formatRange = useFormatDateRange();
  const dayCount = useDayCount();
  const { can } = useAccess();
  const overrideLockout = can("pipeline.override_lockout");
  const overrideBookings = can("pipeline.override_bookings");
  const isSelectable = (day: CalendarDay) => isBookable(day, me, { overrideLockout, overrideBookings });
  const range = useRangePicker(MAX_BOOKING_DAYS, isSelectable);
  // The caller's own departments; a super admin can also book for any other, on its behalf.
  const own = React.useMemo(
    () => me.departments.filter((d) => !ownIds || ownIds.has(d.id)),
    [me.departments, ownIds],
  );
  const others = React.useMemo(
    () => (me.is_super_admin ? me.departments.filter((d) => !own.includes(d)) : []),
    [me.departments, me.is_super_admin, own],
  );
  const ordered = React.useMemo(() => [...own, ...others], [own, others]);
  // Start on the caller's own department; someone else's is always a deliberate pick.
  const [departmentId, setDepartmentId] = React.useState<string>(() => (own[0] ? String(own[0].id) : ""));
  const book = useBookRequest();
  const bookOver = useBookOver(me);
  const chosen = me.departments.find((d) => String(d.id) === departmentId);

  const onBook = async () => {
    if (!range.start || !range.end || !departmentId) return;
    const [start, end] = [range.start, range.end];
    try {
      await bookOver.guard(start, end, undefined, async (bumps) => {
        try {
          const request = await book.mutateAsync({ departmentId: Number(departmentId), start, end, bumps });
          toast.success(t("booked"));
          router.push(`/pipeline/requests/${request.id}`);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : t("failed"));
        }
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  return (
    <div className="flex flex-col gap-5 max-md:pb-28">
      {bookOver.dialog}
      <p className="text-ink-2 text-sm text-pretty">{t(overrideBookings ? "hintSuperAdmin" : "hint", { max: MAX_BOOKING_DAYS })}</p>
      <BookingCalendar
        selected={range.selected}
        range={{ start: range.start, end: range.end }}
        flash={range.flash}
        onDayClick={range.onDayClick}
        isSelectable={isSelectable}
        toolbar={
          <Button variant="ghost" size="sm" onClick={onDone}>
            <X />
            {t("cancel")}
          </Button>
        }
      />

      {/* One department is the answer already; only ask when there is a choice. */}
      {ordered.length > 1 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="border-line mb-2 w-full border-b pb-2 text-base font-bold">{t("pickDepartment")}</legend>
          {own.length ? (
            <DepartmentChoices
              label={others.length ? t("yourDepartments") : undefined}
              departments={own}
              value={departmentId}
              onChange={setDepartmentId}
            />
          ) : null}
          {others.length ? (
            <DepartmentChoices
              label={t("otherDepartments")}
              departments={others}
              value={departmentId}
              onChange={setDepartmentId}
            />
          ) : null}
          {chosen && others.includes(chosen) ? (
            <BehalfNote>{t("onBehalf", { name: isolate(departmentName(chosen)) })}</BehalfNote>
          ) : null}
        </fieldset>
      ) : null}

      <div data-action-bar="" className="bg-card border-line flex items-center gap-3 border-t px-4 pt-3 pb-3 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-md:z-30 md:rounded-xl md:border-0 md:ring-1 md:ring-line">
        <div className="flex min-w-0 flex-1 flex-col leading-snug">
          {range.start && range.end ? (
            <>
              <b className="tabular text-[17px] font-bold">{formatRange(range.start, range.end)}</b>
              <span className="text-ink-2 truncate text-[13px]">
                {dayCount(range.start, range.end)}
                {chosen ? ` · ${departmentName(chosen)}` : ""} · {t("heldFor")}
              </span>
            </>
          ) : (
            <span className="text-ink-2 text-sm">{t("pickDays")}</span>
          )}
        </div>
        <Button variant="default" size="lg" className="min-w-32" onClick={onBook} disabled={!range.start || !departmentId || book.isPending}>
          <CalendarCheck />
          {t("book")}
        </Button>
      </div>
    </div>
  );
}

function DepartmentChoices({
  label,
  departments,
  value,
  onChange,
}: {
  label?: string;
  departments: PipelineMe["departments"];
  value: string;
  onChange: (id: string) => void;
}) {
  const departmentName = useDepartmentName();
  return (
    <div className="flex flex-col gap-2">
      {label ? <span className="text-ink-2 text-[12.5px] font-bold">{label}</span> : null}
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {departments.map((d) => {
          const on = String(d.id) === value;
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(String(d.id))}
              className={`inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-bold transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                on ? "bg-foreground text-background" : "bg-card text-foreground shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--line-strong)]"
              }`}
            >
              <bdi>{departmentName(d)}</bdi>
            </button>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { addDays, endOfMonth, format, isSameDay, set, startOfDay, startOfMonth } from "date-fns";
import { ar, enGB } from "date-fns/locale";
import { CalendarIcon, ClockIcon, Plus, X } from "lucide-react";

import { usePipelineCalendar } from "@/hooks/use-pipeline";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** One day of the event as the form holds it. `id` is a saved day: it keeps its attendance when it moves. */
export type EventDayDraft = { id?: string; start: Date; end: Date };

/** Granularity of the time dropdown. */
const TIME_STEP_MINUTES = 15;

/**
 * Every step of the day as "HH:mm", plus `current` when it falls between steps
 * so an event saved at 10:07 still shows its own time instead of snapping.
 */
function buildTimeOptions(current: string): string[] {
  const options: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += TIME_STEP_MINUTES) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    options.push(
      `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`
    );
  }

  if (!options.includes(current)) {
    options.push(current);
    options.sort();
  }

  return options;
}

/** date-fns locale for the reader's language: Arabic or English month and AM/PM words, Western digits. */
function useDateFnsLocale() {
  return useLocale() === "ar" ? ar : enGB;
}

/** "14:30" -> "2:30 PM" / "2:30 م", matching the format used in the trigger label. */
function formatTimeLabel(time: string, locale: typeof enGB): string {
  const [hours, mins] = time.split(":").map(Number);
  return format(set(new Date(), { hours, minutes: mins }), "h:mm a", { locale });
}

function TimeSelect({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const options = React.useMemo(() => buildTimeOptions(value), [value]);
  const dateLocale = useDateFnsLocale();

  return (
          <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label} className="w-full justify-between font-medium tabular-nums">
          <span className="flex items-center gap-2">
            <ClockIcon className="size-3.5 shrink-0 text-ink-2" />
            {/* The label is always Latin ("10:00 AM"), so keep it LTR in Arabic. */}
            <span dir="ltr">
              <SelectValue />
            </span>
          </span>
        </SelectTrigger>
        <SelectContent
          className="max-h-60"
          // Match the trigger instead of the wider default, so the list does
          // not hang off the side of the field it belongs to.
          style={{ minWidth: "var(--radix-select-trigger-width)" }}
        >
          {options.map((option) => (
            <SelectItem key={option} value={option} className="tabular-nums">
              <span dir="ltr">{formatTimeLabel(option, dateLocale)}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
  );
}

/** `date` with the hour and minute of `time`. */
const at = (date: Date, time: Date) =>
  set(startOfDay(date), { hours: time.getHours(), minutes: time.getMinutes() });

/** The same hours on another date. An end that is not after the start is on the next morning. */
function onDate(date: Date, start: Date, end: Date): Pick<EventDayDraft, "start" | "end"> {
  const from = at(date, start);
  const to = at(date, end);
  return { start: from, end: to > from ? to : addDays(to, 1) };
}

/** A fresh day: six to eight in the evening, when the club meets. */
export const newEventDay = (date: Date): EventDayDraft => ({
  start: set(startOfDay(date), { hours: 18 }),
  end: set(startOfDay(date), { hours: 20 }),
});

/** One month to pick a date from, with the days the club closed off the table. */
function DayCalendar({ day, others, onPick }: { day: Date; others: Date[]; onPick: (date: Date) => void }) {
  const t = useTranslations("eventForm.days");
  const [month, setMonth] = React.useState(() => startOfMonth(day));
  const key = (date: Date) => format(date, "yyyy-MM-dd");
  const { data } = usePipelineCalendar(key(month), key(endOfMonth(month)));
  const closed = new Set((data?.days ?? []).filter((d) => d.status === "banned" && d.date !== key(day)).map((d) => d.date));
  return (
    <>
      <Calendar
        mode="single"
        required
        selected={day}
        month={month}
        onMonthChange={setMonth}
        disabled={[...others, (date: Date) => closed.has(key(date))]}
        onSelect={onPick}
        className="p-3 max-sm:[--cell-size:--spacing(10)]"
      />
      {closed.size ? <p className="text-ink-2 border-line border-t px-4 py-2.5 text-[13px]">{t("closed", { count: closed.size })}</p> : null}
    </>
  );
}

/**
 * The event's days, one row each: its date and its hours. Days need not follow
 * each other, so a Sunday and a Wednesday are two rows and nothing in between.
 */
export function EventDaysField({
  value,
  onChange,
  describedBy,
}: {
  value: EventDayDraft[];
  onChange: (days: EventDayDraft[]) => void;
  describedBy?: string;
}) {
  const t = useTranslations("eventForm.days");
  const dateLocale = useDateFnsLocale();
  const [openRow, setOpenRow] = React.useState<number | null>(null);

  const replace = (index: number, day: Pick<EventDayDraft, "start" | "end">) =>
    onChange(value.map((old, i) => (i === index ? { ...old, ...day } : old)));

  const setTime = (index: number, edge: "start" | "end", time: string) => {
    const day = value[index];
    const [hours, minutes] = time.split(":").map(Number);
    const picked = set(day.start, { hours, minutes });
    if (edge === "end") return replace(index, onDate(day.start, day.start, picked));
    // The end moves along, so a two-hour day stays two hours long.
    replace(index, { start: picked, end: new Date(picked.getTime() + (day.end.getTime() - day.start.getTime())) });
  };

  const add = () => {
    const last = value.reduce<EventDayDraft | undefined>((a, b) => (a && a.start > b.start ? a : b), undefined);
    onChange([...value, last ? onDate(addDays(last.start, 1), last.start, last.end) : newEventDay(new Date())]);
  };

  return (
    <div className="flex flex-col gap-3" role="group" aria-label={t("label")} aria-describedby={describedBy}>
      <ol className="flex flex-col gap-3">
        {value.map((day, index) => {
          const overnight = !isSameDay(day.start, day.end);
          return (
            <li
              key={day.id ?? `new-${index}`}
              className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 max-sm:border-line max-sm:border-b max-sm:pb-3 max-sm:last:border-0 max-sm:last:pb-0 sm:grid-cols-[minmax(0,1.5fr)_1fr_1fr_auto]"
            >
              <Popover open={openRow === index} onOpenChange={(open) => setOpenRow(open ? index : null)}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="field"
                    aria-label={t("date", { number: index + 1, date: format(day.start, "EEEE d MMMM", { locale: dateLocale }) })}
                    className="w-full min-w-0 justify-start text-start font-medium max-sm:col-span-2"
                  >
                    <CalendarIcon className="text-ink-2 shrink-0" />
                    <span className="min-w-0 truncate">{format(day.start, "EEEE d MMMM", { locale: dateLocale })}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start" collisionPadding={16}>
                  <DayCalendar
                    day={day.start}
                    // Two rows on one date would be one day.
                    others={value.filter((_, i) => i !== index).map((other) => other.start)}
                    onPick={(date) => {
                      replace(index, onDate(date, day.start, day.end));
                      setOpenRow(null);
                    }}
                  />
                </PopoverContent>
              </Popover>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-ink-2 sm:order-last"
                disabled={value.length === 1}
                aria-label={t("remove", { number: index + 1 })}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                <X />
              </Button>
              <TimeSelect label={t("from")} value={format(day.start, "HH:mm")} onChange={(time) => setTime(index, "start", time)} />
              <TimeSelect label={t("to")} value={format(day.end, "HH:mm")} onChange={(time) => setTime(index, "end", time)} />
              {overnight ? <p className="text-ink-2 col-span-full text-[14px]">{t("overnight")}</p> : null}
            </li>
          );
        })}
      </ol>
      <Button type="button" variant="outline" className="self-start" onClick={add}>
        <Plus />
        {t("add")}
      </Button>
    </div>
  );
}

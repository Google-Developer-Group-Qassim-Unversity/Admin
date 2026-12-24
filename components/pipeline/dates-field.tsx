"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, ChevronDown, ChevronUp } from "lucide-react";

import { BookingCalendar } from "@/components/pipeline/booking-calendar";
import { useFormatDays } from "@/components/pipeline/shared";
import { Button } from "@/components/ui/button";
import { useDayPicker } from "@/hooks/use-day-picker";
import type { CalendarDay } from "@/lib/pipeline-types";

/** An event's days on a form: what they are now, and a calendar to pick others, which starts a new pick. */
export function DatesField({
  label,
  value,
  onChange,
  maxDays,
  isSelectable,
  children,
}: {
  label?: string;
  value: readonly string[];
  /** The new days, and the calendar's days they were picked from. */
  onChange: (days: string[], loaded: ReadonlyMap<string, CalendarDay>) => void;
  maxDays: number;
  isSelectable: (day: CalendarDay) => boolean;
  /** Shown between the days and the calendar. */
  children?: React.ReactNode;
}) {
  const t = useTranslations("pipeline.amend");
  const formatDays = useFormatDays();
  const picker = useDayPicker(maxDays, isSelectable);
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          {label ? <span className="text-ink-2 text-[13px] font-medium">{label}</span> : null}
          <span className="tabular text-[15px] font-bold">{value.length ? formatDays(value) : t("emptyValue")}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={open}
          onClick={() => {
            picker.reset();
            setOpen((v) => !v);
          }}
        >
          <CalendarDays />
          {open ? t("hideCalendar") : t("pickDates")}
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </Button>
      </div>
      {children}
      {open ? (
        <div className="bg-background ring-line rounded-xl p-3 ring-1">
          <BookingCalendar
            selected={picker.selected}
            flash={picker.flash}
            onDayClick={(day, loaded) => {
              const next = picker.onDayClick(day, loaded);
              if (next?.length) onChange(next, loaded);
            }}
            isSelectable={isSelectable}
            openOn={value[0]}
            showNotes={false}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Each day's mode after the days change: kept where it was said, the first one said for the rest. */
export function modesFor<M>(days: readonly string[], modes: Record<string, M> | null | undefined, fallback: M): Record<string, M> {
  const rest = Object.values(modes ?? {})[0] ?? fallback;
  return Object.fromEntries(days.map((day) => [day, modes?.[day] ?? rest]));
}

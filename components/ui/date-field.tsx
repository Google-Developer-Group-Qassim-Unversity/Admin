"use client";

import * as React from "react";
import { CalendarIcon } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import { PickerField } from "@/components/ui/picker-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useFormatters } from "@/lib/format";

/** "2026-12-26" as a local date. `new Date(text)` would read it as UTC and can land on the day before. */
function parseDay(value: string | null | undefined): Date | undefined {
  const [year, month, day] = (value ?? "").split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : undefined;
}

const two = (n: number) => String(n).padStart(2, "0");
const toDay = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

/** One day, as the API writes it ("2026-12-26"), picked from a month. Never the browser's own date input: it speaks its own language and calendar. */
export function DateField({
  value,
  onValueChange,
  min,
  max,
  years = false,
  ...props
}: Omit<React.ComponentProps<typeof PickerField>, "value" | "children" | "icon"> & {
  value: string | null | undefined;
  onValueChange: (value: string) => void;
  /** Days before this one can't be picked. */
  min?: string;
  /** Nor days after this one. */
  max?: string;
  /** Jump by month and year, for dates far from today. */
  years?: boolean;
}) {
  const fmt = useFormatters();
  const [open, setOpen] = React.useState(false);
  const selected = parseDay(value);
  const first = parseDay(min);
  const final = parseDay(max);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <PickerField icon={CalendarIcon} {...props}>
          {selected ? fmt.custom(selected, { day: "numeric", month: "long", year: "numeric" }) : null}
        </PickerField>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          autoFocus
          mode="single"
          selected={selected}
          defaultMonth={selected ?? first}
          {...(years ? { captionLayout: "dropdown", startMonth: new Date(2020, 0), endMonth: new Date(2035, 11) } : {})}
          disabled={[...(first ? [{ before: first }] : []), ...(final ? [{ after: final }] : [])]}
          onSelect={(date) => {
            if (!date) return;
            onValueChange(toDay(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

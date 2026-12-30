import * as React from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

import { PICKER, PICKER_ARROW } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** The field that opens a calendar (or anything else in a popover), so it looks like every other field. Goes in `PopoverTrigger asChild`. */
export function PickerField({
  icon: Icon,
  placeholder,
  invalid,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "type"> & { icon?: LucideIcon; placeholder?: string; invalid?: boolean }) {
  return (
    <button type="button" aria-invalid={invalid || undefined} className={cn(PICKER, "h-11 w-full", !children && "text-ink-3 font-normal", className)} {...props}>
      {Icon ? <Icon className="text-ink-3 size-[18px] shrink-0" aria-hidden="true" /> : null}
      <span className="min-w-0 flex-1 truncate">{children || placeholder}</span>
      <ChevronDown className={PICKER_ARROW} aria-hidden="true" />
    </button>
  );
}

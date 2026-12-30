"use client";

import * as React from "react";
import { Check, ChevronDown, LoaderCircle, Plus } from "lucide-react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PICKER, PICKER_ARROW } from "@/components/ui/styles";
import { normalizeArabic } from "@/lib/search-utils";
import { cn } from "@/lib/utils";

export type ComboboxOption = {
  value: string;
  label: string;
  /** A quieter line under it, only in the list. */
  hint?: string;
};

/**
 * A select you can type in, for a list too long to scroll. Arabic letters match
 * whichever way they are typed. With `createLabel`, what was typed can be
 * taken as the answer when the list doesn't have it.
 */
export function Combobox({
  id,
  label,
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  createLabel,
  loading = false,
  disabled = false,
  invalid = false,
  className,
}: {
  id?: string;
  label: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyMessage: string;
  createLabel?: (typed: string) => string;
  loading?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  // An answer that was typed in isn't in the list.
  const shown = options.find((option) => option.value === value)?.label ?? (createLabel ? value : "");
  const text = typed.trim();
  const creating = createLabel && text && !options.some((option) => normalizeArabic(option.label) === normalizeArabic(text));
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setTyped("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          aria-label={shown ? `${label}: ${shown}` : label}
          aria-busy={loading || undefined}
          disabled={disabled || loading}
          className={cn(PICKER, "h-11 w-full", !shown && "text-ink-3 font-normal", className)}
        >
          <span className="cut-name min-w-0 flex-1 truncate">{shown || placeholder}</span>
          {loading ? <LoaderCircle className="text-ink-3 size-4 shrink-0 animate-spin" aria-hidden="true" /> : <ChevronDown className={PICKER_ARROW} aria-hidden="true" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className="w-(--radix-popover-trigger-width) min-w-64 gap-0 p-0">
        <Command
          filter={(_, search, keywords) => (keywords?.[0] === undefined || normalizeArabic(keywords[0]).includes(normalizeArabic(search.trim())) ? 1 : 0)}
          defaultValue={value}
        >
          <CommandInput placeholder={searchPlaceholder} value={typed} onValueChange={setTyped} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem key={option.value} value={option.value} keywords={[option.label]} data-chosen={option.value === value || undefined} onSelect={() => pick(option.value)}>
                  <span className="flex min-w-0 flex-1 flex-col *:cut-name">
                    <span>{option.label}</span>
                    {option.hint ? <span className="text-ink-2 text-[13px] font-normal">{option.hint}</span> : null}
                  </span>
                  {option.value === value ? <Check className="text-blue" strokeWidth={3} aria-hidden="true" /> : null}
                </CommandItem>
              ))}
              {creating ? (
                <CommandItem value={`create ${text}`} onSelect={() => pick(text)}>
                  <Plus aria-hidden="true" />
                  <span className="min-w-0 flex-1 wrap-anywhere">{createLabel(text)}</span>
                </CommandItem>
              ) : null}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

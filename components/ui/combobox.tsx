"use client";

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { normalizeArabic } from "@/lib/search-utils";
import { cn } from "@/lib/utils";

export type ComboboxOption = { value: string; label: string };

/** A select you can type in, for lists too long to scroll. Arabic letters match whichever way they are typed. */
export function Combobox({
  label,
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  className,
}: {
  label: string;
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyMessage: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const chosen = options.find((option) => option.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="field"
          role="combobox"
          aria-expanded={open}
          aria-label={chosen ? `${label}: ${chosen.label}` : label}
          className={cn("min-w-0 justify-between font-medium", !chosen && "text-ink-2", className)}
        >
          <bdi className="min-w-0 truncate">{chosen?.label ?? placeholder}</bdi>
          <ChevronsUpDown className="text-ink-2 size-4 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} className="w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command filter={(_, search, keywords) => (normalizeArabic(keywords?.[0] ?? "").includes(normalizeArabic(search.trim())) ? 1 : 0)}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  keywords={[option.label]}
                  onSelect={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <bdi className="min-w-0 flex-1 truncate">{option.label}</bdi>
                  {option.value === value ? <Check className="size-4" /> : null}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

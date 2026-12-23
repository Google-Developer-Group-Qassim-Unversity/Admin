"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { ActionWithUsage } from "@/lib/api-types";
import { useFormatters } from "@/lib/format";

/** How many of the most used reasons show as chips; the rest are one tap away under "Other reason". */
const CHIPS = 5;

/**
 * Reasons from the values list (`actions`) as chips, most used first, and an
 * outlined "Other reason" chip that searches the whole list. Tapping the
 * chosen chip again clears it. `label` is an old grant's free-text reason.
 */
export function ReasonPicker({
  reasons,
  value,
  label,
  onChange,
  disabled,
}: {
  reasons: ActionWithUsage[];
  value: number | null;
  label: string | null;
  onChange: (reason: ActionWithUsage | null) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("givePoints");
  const fmt = useFormatters();
  const locale = useLocale();
  const name = (r: ActionWithUsage) => (locale === "ar" ? r.ar_action_name || r.action_name : r.action_name || r.ar_action_name);
  const [open, setOpen] = React.useState(false);
  const chips = reasons.slice(0, CHIPS);
  const chosen = value === null ? undefined : reasons.find((r) => r.id === value);
  if (chosen && !chips.includes(chosen)) chips.push(chosen);
  const chipText = (r: ActionWithUsage) => t("reasonPoints", { name: name(r), points: fmt.number(r.points) });

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("reason")}>
      {chips.map((reason) => {
        const pressed = reason.id === value;
        return (
          <Button
            key={reason.id}
            type="button"
            size="sm"
            variant={pressed ? "default" : "outline"}
            aria-pressed={pressed}
            disabled={disabled}
            onClick={() => onChange(pressed ? null : reason)}
            className="font-medium"
          >
            <bdi>{chipText(reason)}</bdi>
          </Button>
        );
      })}
      {label && value === null ? (
        <Button type="button" size="sm" variant="default" aria-pressed disabled={disabled} onClick={() => onChange(null)}>
          <bdi>{label}</bdi>
        </Button>
      ) : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" size="sm" variant="ghost" disabled={disabled} className="border-line-strong border border-dashed font-medium">
            <Plus />
            {t("moreReasons")}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(22rem,calc(100vw-2rem))] p-0" align="start">
          <Command>
            <CommandInput placeholder={t("searchReasons")} />
            <CommandList>
              <CommandEmpty>{t("noReasons")}</CommandEmpty>
              <CommandGroup>
                {value !== null ? (
                  <CommandItem
                    value={t("noReason")}
                    onSelect={() => {
                      onChange(null);
                      setOpen(false);
                    }}
                  >
                    {t("noReason")}
                  </CommandItem>
                ) : null}
                {reasons.map((reason) => (
                  <CommandItem
                    key={reason.id}
                    value={`${reason.ar_action_name} ${reason.action_name} ${reason.id}`}
                    onSelect={() => {
                      onChange(reason);
                      setOpen(false);
                    }}
                    data-checked={reason.id === value}
                  >
                    <bdi className="flex-1">{name(reason)}</bdi>
                    <span className="tabular text-ink-2">{fmt.number(reason.points)}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

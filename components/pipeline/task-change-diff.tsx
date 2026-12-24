"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";

import { useFormatDays } from "@/components/pipeline/shared";
import { daysBetween } from "@/lib/days";
import { isolate, useTimeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayMode, EventType, FieldDiff, TaskChange } from "@/lib/pipeline-types";

const DAY_MODE_KEYS: Record<DayMode, string> = {
  on_site: "on_site",
  online: "online",
};

/**
 * The days moving is one change. The backend lists every day when some are apart, and otherwise only names
 * whichever of the first and last day moved.
 */
function shownChanges(changes: FieldDiff[]): FieldDiff[] {
  const of = (field: string) => changes.find((c) => c.field === field);
  const [first, last] = [of("start_date"), of("end_date")];
  const between = (from: unknown, to: unknown) => (typeof from === "string" && typeof to === "string" ? daysBetween(from, to) : null);
  const days =
    of("dates") ?? (first && last ? { field: "dates", from: between(first.from, last.from), to: between(first.to, last.to) } : undefined);
  if (!days) return changes;
  return [days, ...changes.filter((c) => !["dates", "start_date", "end_date"].includes(c.field))];
}

/** Format a single amendment diff value into localized, human-readable text. */
export function useFormatDiffValue() {
  const td = useTranslations("pipeline.details");
  const ta = useTranslations("pipeline.amend");
  const locale = useLocale();
  const formatDays = useFormatDays();

  return React.useCallback(
    (field: string, value: unknown): string => {
      if (value === null || value === undefined || value === "") return ta("emptyValue");
      if (field === "dates" && Array.isArray(value)) return value.length ? formatDays(value) : ta("emptyValue");
      if (field === "start_date" || field === "end_date") {
        return typeof value === "string" ? formatDays([value]) : String(value);
      }
      if (field === "daily_start_time" || field === "daily_end_time") {
        return typeof value === "string" ? value.slice(0, 5) : String(value);
      }
      if (field === "event_type" && typeof value === "string") {
        return td(`eventTypes.${value as EventType}`);
      }
      if (field === "audience" && typeof value === "string") {
        return td(`audiences.${value}`);
      }
      if (field === "registration" && typeof value === "string") {
        return td(`registrations.${value}`);
      }
      if (field === "location_scope" && typeof value === "string") {
        return td(`locationScopes.${value}`);
      }
      if (field === "is_official" && typeof value === "boolean") {
        return value ? ta("yes") : ta("no");
      }
      if (field === "day_modes" && typeof value === "object" && value !== null) {
        const entries = Object.entries(value as Record<string, string>)
          .filter(([, m]) => m in DAY_MODE_KEYS)
          .sort(([a], [b]) => a.localeCompare(b));
        if (!entries.length) return ta("emptyValue");
        const distinct = new Set(entries.map(([, m]) => m));
        if (distinct.size === 1) {
          return td(`modes.${entries[0][1] as DayMode}`);
        }
        return entries
          .map(([day, m]) => `${formatDays([day])}: ${td(`modes.${m as DayMode}`)}`)
          .join(locale === "ar" ? " · " : " · ");
      }
      if (Array.isArray(value)) return value.join(locale === "ar" ? "، " : ", ");
      return String(value);
    },
    [td, ta, locale, formatDays],
  );
}

/** Localized label for an amended field key. */
export function useAmendFieldLabel() {
  const t = useTranslations("pipeline.amend.fields");
  return React.useCallback(
    (field: string): string => {
      try {
        return t(field as never);
      } catch {
        return field;
      }
    },
    [t],
  );
}

/**
 * Displays what changed in an amendment and why.
 *
 * Inside a reopened team's `<StateCard>`, render inside `<CardPanel>` so there is
 * still one dark card per region (`DESIGN.md` §1 & §4). Outside a card
 * (e.g. a notified team that stays done), pass `quiet` for a neutral card.
 */
export function TaskChangeDiff({
  change,
  quiet = false,
  className,
}: {
  change: TaskChange;
  quiet?: boolean;
  className?: string;
}) {
  const t = useTranslations("pipeline.amend");
  const locale = useLocale();
  const timeAgo = useTimeAgo();
  const fieldLabel = useAmendFieldLabel();
  const formatValue = useFormatDiffValue();
  const Arrow = locale === "ar" ? ArrowLeft : ArrowRight;

  const content = (
    <div className={cn("flex flex-col gap-2.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold">
          <RotateCcw className="size-3.5 shrink-0" aria-hidden="true" />
          {change.action === "reopen" ? t("whatChangedReopened") : t("whatChangedNotified")}
        </span>
        <span className="text-ink-2 text-[12px]">
          {change.actor ? `${isolate(change.actor.name)} · ` : ""}
          {timeAgo(change.at)}
        </span>
      </div>

      {change.changes.length > 0 ? (
        <ul className="border-line divide-line flex flex-col divide-y rounded-lg border">
          {shownChanges(change.changes).map((diff: FieldDiff) => (
            <li
              key={diff.field}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-3 py-2 text-[13px]"
            >
              <span className="text-ink-2 font-medium">{fieldLabel(diff.field)}</span>
              <span className="tabular flex flex-wrap items-center gap-1.5 font-semibold">
                <span className="text-ink-2 line-through decoration-current/45">
                  <bdi>{formatValue(diff.field, diff.from)}</bdi>
                </span>
                <Arrow className="text-ink-3 size-3.5 shrink-0" aria-hidden="true" />
                <span className="text-foreground">
                  <bdi>{formatValue(diff.field, diff.to)}</bdi>
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {change.reason ? (
        <p className="text-ink-2 text-[13px] leading-relaxed text-pretty">
          <span className="text-foreground font-semibold">{t("reasonLabel")}: </span>
          <bdi>{change.reason}</bdi>
        </p>
      ) : null}
    </div>
  );

  if (quiet) {
    return <div className="bg-surface-2 ring-line rounded-xl p-4 ring-1">{content}</div>;
  }
  return content;
}

/**
 * Inline field tag (`تغيّر من ...` / `Changed from ...`) shown next to a field
 * on Logistics' confirmation form when an amendment touched that field.
 */
export function FieldChangedTag({
  change,
  field,
}: {
  change: TaskChange | null | undefined;
  field: string;
}) {
  const t = useTranslations("pipeline.amend");
  const formatValue = useFormatDiffValue();
  if (!change?.changes?.length) return null;
  const hit = shownChanges(change.changes).find((c) => c.field === field);
  if (!hit) return null;

  return (
    <span className="bg-yellow-soft text-yellow-ink tabular inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold">
      {t("changedFrom", { before: isolate(formatValue(hit.field, hit.from)) })}
    </span>
  );
}

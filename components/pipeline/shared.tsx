"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  CornerUpLeft,
  DoorOpen,
  Lock,
  Megaphone,
  Palette,
  PencilLine,
  Send,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";

import { STAGE_STEP, STAGE_TONE } from "@/components/status-badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { usePipelineMe } from "@/hooks/use-pipeline";
import type { CalendarDay, EventRequestStage, PipelineDepartment, PipelineMe, PipelineTeam } from "@/lib/pipeline-types";
import { intlLocale } from "@/lib/format";

/** A department's name in the reader's language. */
export function useDepartmentName() {
  const locale = useLocale();
  return React.useCallback(
    (department: Pick<PipelineDepartment, "name" | "ar_name"> | null | undefined) =>
      department ? (locale === "ar" ? department.ar_name : department.name) : "",
    [locale],
  );
}

/**
 * Renders its children only for someone who can use the pipeline, with the
 * caller's pipeline profile. The backend enforces every rule; this only saves
 * a person without access from a page of failed requests.
 */
export function PipelineGate({ children }: { children: (me: PipelineMe) => React.ReactNode }) {
  const t = useTranslations("pipeline");
  const { data: me, isPending, error } = usePipelineMe();

  if (isPending) {
    return <Skeleton className="h-64 w-full rounded-xl" />;
  }
  if (error || !me?.has_access) {
    return (
      <Empty className="bg-card ring-line rounded-xl border-0 ring-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Lock />
          </EmptyMedia>
          <EmptyTitle>{t("noAccess.title")}</EmptyTitle>
          <EmptyDescription>{error ? error.message : t("noAccess.description")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return <>{children(me)}</>;
}

/** "5–7 Oct" for a range of ISO days, in the reader's language. */
export function useFormatDateRange() {
  const locale = useLocale();
  return React.useMemo(() => {
    const formatter = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" });
    return (start: string, end?: string | null) => {
      const from = new Date(`${start}T00:00:00Z`);
      if (!end || end === start) return formatter.format(from);
      return formatter.formatRange(from, new Date(`${end}T00:00:00Z`));
    };
  }, [locale]);
}

/** "6:00 – 8:00 pm" from two "HH:MM[:SS]" times, in the reader's language. A dash for a missing one. */
export function useFormatTimeRange() {
  const locale = useLocale();
  return React.useMemo(() => {
    const formatter = new Intl.DateTimeFormat(intlLocale(locale), { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
    const at = (time: string) => new Date(`1970-01-01T${time.slice(0, 5)}:00Z`);
    return (start: string | null | undefined, end: string | null | undefined) =>
      start && end ? formatter.formatRange(at(start), at(end)) : start ? formatter.format(at(start)) : "-";
  }, [locale]);
}

/**
 * Whether the caller can pick this day to book: an open one, the days their own
 * request already has when it moves, a locked day with `pipeline.override_lockout`,
 * or a taken one with `pipeline.override_bookings`. A closed day is closed for
 * everyone, super admins too, until someone with `pipeline.bans` opens it.
 */
export function isBookable(
  day: CalendarDay,
  me: PipelineMe,
  options?: { overrideLockout?: boolean; overrideBookings?: boolean; ownRequestId?: string },
) {
  if (day.status === "open") return true;
  if (
    options?.ownRequestId &&
    day.status !== "locked" &&
    day.requests?.length &&
    day.requests.every((r) => r.id === options.ownRequestId)
  ) {
    return true;
  }
  if (day.status === "banned") return false;
  if (day.status === "locked") return Boolean(options?.overrideLockout);
  return Boolean(options?.overrideBookings ?? me.is_super_admin);
}

/** Whether the caller works on at least one pipeline team (or is a super admin). */
export function hasTeam(me: PipelineMe | undefined) {
  return Boolean(me && (me.is_super_admin || me.departments.some((d) => d.teams.length > 0)));
}

/** The icon on a request's tile, by stage. */
export const STAGE_ICON: Record<EventRequestStage, LucideIcon> = {
  draft: PencilLine,
  in_review: DoorOpen,
  returned: CornerUpLeft,
  media: Megaphone,
  ready: Send,
  published: Check,
  cancelled: X,
};

export const TEAM_ICON: Record<PipelineTeam, LucideIcon> = {
  design: Palette,
  logistics: Truck,
  media: Megaphone,
};

/** Props for `<StepDots>` that show where a request at `stage` stands. */
export function stepsFor(stage: EventRequestStage) {
  return {
    current: Math.max(0, STAGE_STEP[stage]),
    tone: STAGE_TONE[stage],
    returned: stage === "returned",
    done: stage === "published",
  };
}

/** "Draft · Step 1 of 5", for screen readers and the card. */
export function useStageWords() {
  const t = useTranslations("pipeline");
  return (stage: EventRequestStage) =>
    stage === "published" || stage === "cancelled"
      ? t(`stage.${stage}`)
      : `${t(`stage.${stage}`)} · ${t("progress.step", { current: STAGE_STEP[stage] + 1, total: 5 })}`;
}

"use client";

import { useTranslations } from "next-intl";

import { HistoryList, type HistoryEntry } from "@/components/history-list";
import type { Tone } from "@/components/gdg";
import { useFormatDays } from "@/components/pipeline/shared";
import { daysBetween } from "@/lib/days";
import { useListFormat } from "@/lib/format";
import type { EventRequestDetail, EventRequestStage, HistoryItem, PipelineTeam } from "@/lib/pipeline-types";

/**
 * Who did what to the request, newest first: every step, edit and automatic
 * change, each with the person and the time. When something goes wrong, this
 * says who to talk to.
 */
export function RequestHistory({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.history");
  const describe = useDescribe();

  if (!request.history.length) return null;
  const entries: HistoryEntry[] = [...request.history].reverse().map((item) => ({
    at: item.at,
    actor: item.actor?.name ?? t("automatic"),
    tone: TONE[item.action],
    ...describe(item),
  }));

  return (
    <HistoryList
      id="request-history"
      title={t("title")}
      entries={entries}
      showAll={(count) => t("showAll", { count })}
    />
  );
}

/** The steps that changed the request's state get its colour; the rest are neutral. */
const TONE: Partial<Record<HistoryItem["action"], Tone>> = {
  returned: "red",
  dates_banned: "red",
  hold_expired: "red",
  penalty_grown: "red",
  event_deleted: "red",
  overridden: "red",
  cancelled: "red",
  task_reopened: "yellow",
  task_done: "green",
  published: "green",
};

/** One history row in words: what was done, and any detail worth a second line. */
function useDescribe() {
  const t = useTranslations("pipeline.history.actions");
  const tt = useTranslations("pipeline.teams");
  const ts = useTranslations("pipeline.stage");
  const tl = useTranslations("eventLevels");
  const list = useListFormat();
  const formatDays = useFormatDays();
  /** A row keeps the first and last day, and every day when they are apart. */
  const dates = (ends: unknown, each?: unknown) => {
    if (Array.isArray(each)) return formatDays(each as string[]);
    const [start, end] = (Array.isArray(ends) ? ends : []) as (string | null | undefined)[];
    return formatDays(start ? daysBetween(start, end ?? start) : null);
  };

  return (item: HistoryItem): { text: string; note?: string } => {
    const d = item.details ?? {};
    const team = typeof d.team === "string" ? tt(d.team as PipelineTeam) : "";
    switch (item.action) {
      case "booked":
        return { text: t("booked", { dates: dates([d.start_date, d.end_date], d.dates) }) };
      case "redated":
        return { text: t("redated", { dates: dates(d.to, d.to_dates) }) };
      case "details_edited": {
        // The event's own settings, set from the Publish station: each as `[before, after]`.
        const event = (d.event ?? null) as Record<string, [string, string]> | null;
        if (event) {
          const parts = [
            event.level ? t("eventLevel", { level: tl(event.level[1]) }) : null,
            event.meeting_url_visibility ? t(`eventLink.${event.meeting_url_visibility[1]}`) : null,
          ].filter(Boolean);
          return { text: parts.length ? list(parts as string[]) : t("eventSettings") };
        }
        return { text: t(d.after_submit ? "detailsEditedAfterSubmit" : "detailsEdited") };
      }
      case "brief_edited":
        return { text: t(d.after_submit ? "briefEditedAfterSubmit" : "briefEdited", { team }) };
      case "returned":
        return { text: t("returned"), note: typeof d.notes === "string" ? d.notes : undefined };
      case "resubmitted":
        return {
          text: t("resubmitted"),
          note: d.late_days ? t("late", { days: Number(d.late_days), points: Number(d.points) }) : undefined,
        };
      case "dates_moved":
        return {
          text: t("datesMoved", { from: dates(d.from, d.from_dates), to: dates(d.to, d.to_dates) }),
          note: typeof d.reason === "string" ? d.reason : undefined,
        };
      case "poster_uploaded":
        return { text: t(d.replaced ? "posterReplaced" : "posterUploaded") };
      case "task_done":
        // Logistics' finishing carries what it confirmed differently, and why.
        return { text: t("taskDone", { team }), note: typeof d.reason === "string" ? d.reason : undefined };
      case "published":
        return { text: t("published", { id: Number(d.event_id) }) };
      case "hold_expired":
        return { text: t("holdExpired") };
      case "dates_banned":
        return {
          text: t("datesBanned", { dates: dates([d.start_date, d.end_date], d.dates) }),
          note: typeof d.reason === "string" ? d.reason : undefined,
        };
      case "penalty_grown":
        return { text: t("penaltyGrown", { days: Number(d.late_days), points: Number(d.points) }) };
      case "cancelled":
        return {
          text: typeof d.stage === "string" ? t("cancelledAt", { stage: ts(d.stage as EventRequestStage) }) : t("cancelled"),
          note: Array.isArray(d.dates) && d.dates[0] ? dates(d.dates, d.days) : undefined,
        };
      case "event_deleted":
        return { text: t("eventDeleted", { id: Number(d.event_id) }) };
      case "overridden":
        return {
          text: t(d.outcome === "cancel" ? "overriddenCancelled" : "overriddenRescheduled", {
            dates: dates([d.start_date, d.end_date], d.dates),
          }),
        };
      case "amended": {
        const fields = Array.isArray(d.changes)
          ? (d.changes as { field?: string }[]).map((c) => c.field).filter((f): f is string => Boolean(f))
          : [];
        return {
          text: fields.length ? t("amendedCount", { count: fields.length }) : t("amended"),
          note: typeof d.reason === "string" ? d.reason : undefined,
        };
      }
      case "task_reopened":
        return {
          text: t("taskReopened", { team }),
          note: typeof d.reason === "string" ? d.reason : undefined,
        };
      case "event_synced_back":
        return {
          text: t("eventSyncedBack"),
          note: typeof d.reason === "string" ? d.reason : undefined,
        };
      default:
        return { text: t(item.action) };
    }
  };
}

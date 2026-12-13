import * as React from "react";
import { useQueries } from "@tanstack/react-query";

import { useApi } from "@/lib/api/client";
import { useEvents } from "@/hooks/use-event";
import { useSemesters } from "@/hooks/use-semesters";
import { buildAttention, type AttentionItem, type AttentionKind } from "@/lib/attention";
import { isCustomEvent, isEventEnded } from "@/lib/event-lifecycle";
import { parseLocalDateTime } from "@/lib/utils";
import { useAccess } from "@/hooks/use-access";

export type { AttentionItem, AttentionKind };

/** Certificate counts cost one request each, so only the newest few ended events are checked. */
const CERTIFICATE_LOOKBACK = 4;

/**
 * Operational work waiting on an admin right now, derived from the events list.
 * Drafts held by an active pipeline request are omitted, and past or prior-semester
 * manual drafts are collapsed into `oldDraftsCount`.
 */
export function useAttention() {
  const api = useApi();
  const { can } = useAccess();
  const { data: events, isPending, error } = useEvents(undefined);
  const { data: semesters } = useSemesters();

  const now = React.useMemo(() => new Date(), []);
  const nowMs = now.getTime();

  const recentlyEnded = React.useMemo(
    () =>
      (events ?? [])
        .filter((e) => !isCustomEvent(e) && isEventEnded(e, nowMs))
        .sort(
          (a, b) =>
            parseLocalDateTime(b.end_datetime).getTime() -
            parseLocalDateTime(a.end_datetime).getTime(),
        )
        .slice(0, CERTIFICATE_LOOKBACK),
    [events, nowMs],
  );

  const certificateQueries = useQueries({
    queries: recentlyEnded.map((event) => ({
      queryKey: ["certificates", "eligible", event.id] as const,
      queryFn: () => api.certificates.eligibleCount(event.id),
      staleTime: 5 * 60 * 1000,
      // Only for people who send event certificates; the backend refuses events of other departments.
      enabled: can("emails.event"),
    })),
  });

  const { items, oldDraftsCount } = React.useMemo(() => {
    if (!events) return { items: [] as AttentionItem[], oldDraftsCount: 0 };
    const certificateCounts = new Map<number, number>();
    recentlyEnded.forEach((event, i) => {
      const data = certificateQueries[i]?.data;
      if (!data) return;
      const outstanding = data.eligible_count - data.sent_count;
      if (outstanding > 0) certificateCounts.set(event.id, outstanding);
    });
    return buildAttention({ events, now, semesters, certificateCounts });
  }, [events, now, semesters, recentlyEnded, certificateQueries]);

  return { items, oldDraftsCount, isPending, error };
}

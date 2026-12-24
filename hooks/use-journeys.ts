import * as React from "react";
import { useQueries, useQuery } from "@tanstack/react-query";

import { useAccess } from "@/hooks/use-access";
import { useEvents } from "@/hooks/use-event";
import { useInbox, usePipelineMe, usePipelineOverview } from "@/hooks/use-pipeline";
import { usePipelineRole } from "@/components/pipeline/roles";
import { useApi } from "@/lib/api/client";
import type { Event } from "@/lib/api-types";
import { isEventEnded } from "@/lib/event-lifecycle";
import { journeyOfEvent, journeyOfRequest, type Journey, type Reader } from "@/lib/journey";
import type { EventRequestSummary } from "@/lib/pipeline-types";

/** Certificate counts cost one request each, so only the newest few ended events are checked. */
const CERTIFICATE_LOOKBACK = 4;

/** Who is reading, for the journey rules: their own departments and teams, never the ones they only oversee. */
export function useReader() {
  const { access, canOpen } = useAccess();
  const pipelineAllowed = Boolean(access) && canOpen("/pipeline");
  const me = usePipelineMe({ enabled: pipelineAllowed });
  const role = usePipelineRole(me.data);
  const own = React.useMemo(
    () => new Set([...(access?.departments ?? []).map((d) => d.id), ...role.ownDepartmentIds]),
    [access, role],
  );
  // A member who holds nothing in a department follows its events; what they wait for is its leaders' turn.
  const reader = React.useMemo<Reader>(() => {
    const acts = new Set((access?.departments ?? []).filter((d) => d.permissions.includes("events.edit")).map((d) => d.id));
    return { ownsDepartment: (id) => acts.has(id) || role.ownsDepartment(id), ownsTeam: role.ownsTeam };
  }, [access, role]);
  return { reader, role, me, pipeline: pipelineAllowed && me.data?.has_access === true, own };
}

/** Certificates one event still owes its attendees (`eligible_count` leaves out whoever has theirs); 0 until it has ended. */
export function useOwedCertificatesOf(event: Event | undefined, now: number): number {
  const api = useApi();
  const { can } = useAccess();
  const { data } = useQuery({
    queryKey: ["certificates", "eligible", event?.id],
    queryFn: () => api.certificates.eligibleCount(event!.id),
    staleTime: 5 * 60_000,
    enabled: !!event && event.status === "published" && isEventEnded(event, now) && can("emails.event", event.department_id),
  });
  return data?.eligible_count ?? 0;
}

function useOwedCertificates(events: Event[] | undefined, reader: Reader, now: number) {
  const api = useApi();
  const { can } = useAccess();
  const enabled = can("emails.event");
  const ended = React.useMemo(
    () =>
      (events ?? [])
        .filter((e) => isEventEnded(e, now) && e.department_id != null && reader.ownsDepartment(e.department_id))
        .sort((a, b) => b.end_datetime.localeCompare(a.end_datetime))
        .slice(0, CERTIFICATE_LOOKBACK),
    [events, reader, now],
  );
  return useQueries({
    queries: ended.map((event) => ({
      queryKey: ["certificates", "eligible", event.id] as const,
      queryFn: () => api.certificates.eligibleCount(event.id),
      staleTime: 5 * 60_000,
      enabled,
    })),
    combine: (results) =>
      new Map(ended.map((event, i) => [event.id, results[i]?.data?.eligible_count ?? 0])),
  });
}

/** Every event the reader can see, booked to closed, as one list. */
export function useJourneys() {
  const { reader, role, pipeline, own } = useReader();
  const [now] = React.useState(() => Date.now());
  const events = useEvents(undefined);
  const overview = usePipelineOverview(pipeline);
  // A team sees other departments' requests only through its inbox.
  const inbox = useInbox(pipeline && role.ownTeams.length > 0);
  const certificates = useOwedCertificates(events.data, reader, now);

  const journeys = React.useMemo(() => {
    const requests = new Map<string, EventRequestSummary>();
    for (const r of overview.data?.items ?? []) requests.set(r.id, r);
    for (const item of inbox.data ?? []) if (!requests.has(item.request.id)) requests.set(item.request.id, item.request);
    return [
      ...[...requests.values()].map((r) => journeyOfRequest(r, reader, now)),
      ...(events.data ?? []).map((e) => journeyOfEvent(e, reader, now, certificates.get(e.id))),
    ].filter((j): j is Journey => j !== null);
  }, [overview.data, inbox.data, events.data, certificates, reader, now]);

  return {
    journeys,
    own,
    role,
    pipeline,
    now,
    isPending: events.isPending || (pipeline && overview.isPending),
    error: events.error ?? overview.error,
  };
}

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/client";
import type {
  AmendRequestInput,
  BumpOutcome,
  EventRequestDetail,
  EventSettingsInput,
  NotificationScope,
  PipelineTeam,
  RequestListParams,
  UpdateDetailsInput,
} from "@/lib/pipeline-types";

export const pipelineKeys = {
  all: ["pipeline"] as const,
  me: () => [...pipelineKeys.all, "me"] as const,
  calendar: (from: string, to: string) => [...pipelineKeys.all, "calendar", from, to] as const,
  requests: () => [...pipelineKeys.all, "requests"] as const,
  request: (id: string) => [...pipelineKeys.all, "requests", id] as const,
};

/** Which departments the signed-in person acts for, and which department is which team. */
export function usePipelineMe({ enabled = true }: { enabled?: boolean } = {}) {
  const api = useApi();
  return useQuery({ queryKey: pipelineKeys.me(), queryFn: () => api.pipeline.me(), staleTime: 30_000, enabled });
}

export function usePipelineCalendar(from: string, to: string) {
  const api = useApi();
  return useQuery({ queryKey: pipelineKeys.calendar(from, to), queryFn: () => api.pipeline.calendar(from, to) });
}

/** Close days as one block (with its reason), or reopen single days. */
export function useBanDays() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dates, reason, unban }: { dates: string[]; reason?: string; unban?: boolean }) =>
      unban ? api.pipeline.unban(dates) : api.pipeline.ban(dates, reason ?? ""),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pipelineKeys.all }),
  });
}

/** Change a block's reason, or reopen every day of it (``reason`` left out). */
export function useBlockMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ blockId, reason }: { blockId: string; reason?: string }) =>
      reason === undefined ? api.pipeline.removeBlock(blockId) : api.pipeline.editBlock(blockId, reason),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pipelineKeys.all }),
  });
}

export function usePipelineRequests(page = 1) {
  const api = useApi();
  return useQuery({
    queryKey: [...pipelineKeys.requests(), "list", page],
    queryFn: () => api.pipelineRequests.list({ page, pageSize: 20 }),
  });
}

/**
 * One slice of the requests: a department's active or past ones, a team's
 * desk, the whole club. Keyed by its params, so each slice caches on its own
 * and every write refetches them all (they share the `list` prefix).
 */
export function useRequestSlice(params: RequestListParams, { enabled = true }: { enabled?: boolean } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: [...pipelineKeys.requests(), "list", "slice", params],
    queryFn: () => api.pipelineRequests.list(params),
    enabled,
    placeholderData: (previous) => previous,
  });
}

export function usePipelineRequest(id: string, { enabled = true }: { enabled?: boolean } = {}) {
  const api = useApi();
  return useQuery({ queryKey: pipelineKeys.request(id), queryFn: () => api.pipelineRequests.get(id), enabled: enabled && !!id });
}

/**
 * Every request the caller can see, up to 100, for the dashboard's overview:
 * whose turn it is, the stage board. A super admin sees every department; the
 * backend's page size caps it at 100.
 */
export function usePipelineOverview(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...pipelineKeys.requests(), "list", "overview"],
    queryFn: () => api.pipelineRequests.list({ page: 1, pageSize: 100 }),
    enabled,
  });
}

/**
 * Every write on a request returns the fresh request; it replaces the cached
 * one, and the calendar and lists refetch because days may have changed hands.
 */
export function useRequestMutation<V>(id: string, fn: (vars: V) => Promise<EventRequestDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (data) => {
      queryClient.setQueryData(pipelineKeys.request(id), data);
      queryClient.invalidateQueries({ queryKey: [...pipelineKeys.all, "calendar"] });
      queryClient.invalidateQueries({ queryKey: [...pipelineKeys.requests(), "list"] });
      // The request's event (GDG-56) changes with it: drafted, set up, published or deleted.
      // `eventKeys.all`, spelled out to keep use-event out of this module.
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
}

export function useUpdateDetails(id: string) {
  const api = useApi();
  return useRequestMutation(id, (body: UpdateDetailsInput) => api.pipelineRequests.updateDetails(id, body));
}

export function useRedate(id: string) {
  const api = useApi();
  return useRequestMutation(id, ({ start, end, bumps }: { start: string; end: string; bumps?: Record<string, BumpOutcome> }) =>
    api.pipelineRequests.redate(id, start, end, bumps),
  );
}

export function useBookRequest() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      departmentId,
      start,
      end,
      bumps,
    }: {
      departmentId: number;
      start: string;
      end: string;
      bumps?: Record<string, BumpOutcome>;
    }) => api.pipelineRequests.book(departmentId, start, end, bumps),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pipelineKeys.all }),
  });
}

/** Drop a request at any stage before publish. It stays readable, cancelled, until it is deleted. */
export function useCancelRequest(id: string) {
  const api = useApi();
  return useRequestMutation<void>(id, () => api.pipelineRequests.cancel(id));
}

/** Delete a cancelled request for good. */
export function useDeleteRequest() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.pipelineRequests.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: pipelineKeys.request(id) });
      queryClient.invalidateQueries({ queryKey: pipelineKeys.all });
    },
  });
}

export function useSaveBrief(id: string, team: PipelineTeam) {
  const api = useApi();
  return useRequestMutation(id, (brief: Record<string, unknown>) => api.pipelineRequests.saveBrief(id, team, brief));
}

export function useSaveDeliverable(id: string, team: PipelineTeam) {
  const api = useApi();
  return useRequestMutation(id, (deliverable: Record<string, unknown>) =>
    api.pipelineRequests.saveDeliverable(id, team, deliverable),
  );
}

export function useGenerateMeet(id: string) {
  const api = useApi();
  return useRequestMutation<void>(id, () => api.pipelineRequests.generateMeet(id));
}

export function useUploadPoster(id: string) {
  const api = useApi();
  return useRequestMutation(id, (file: File) => api.pipelineRequests.uploadPoster(id, file));
}

/** Design's presentation template: a file, a link, or `null` to take it back. */
export function useSetTemplate(id: string) {
  const api = useApi();
  return useRequestMutation(id, (value: File | string | null) =>
    value === null
      ? api.pipelineRequests.removeTemplate(id)
      : typeof value === "string"
        ? api.pipelineRequests.linkTemplate(id, value)
        : api.pipelineRequests.uploadTemplate(id, value),
  );
}

/** A team ticks or unticks one of its extras (GDG-59). */
export function useTickExtra(id: string) {
  const api = useApi();
  return useRequestMutation(id, ({ team, item, done }: { team: PipelineTeam; item: string; done: boolean }) =>
    api.pipelineRequests.tick(id, team, item, done),
  );
}

export function useSubmitRequest(id: string) {
  const api = useApi();
  return useRequestMutation<void>(id, () => api.pipelineRequests.submit(id));
}

/**
 * The caller's notifications. `mine` (the default, and the bell's count) is
 * their own departments and teams; `club` is everything they can see, which is
 * only wider for a super admin. `enabled` lets the bell skip the call for
 * someone without pipeline access; only `mine` polls.
 */
export function usePipelineNotifications({
  enabled = true,
  scope = "mine",
}: { enabled?: boolean; scope?: NotificationScope } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: [...pipelineKeys.all, "notifications", scope],
    queryFn: () => api.pipeline.notifications({ scope }),
    refetchInterval: scope === "mine" ? 60_000 : false,
    enabled,
  });
}

export function useReadNotifications(scope: NotificationScope = "mine") {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | "all") =>
      id === "all" ? api.pipeline.readAllNotifications(scope) : api.pipeline.readNotification(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [...pipelineKeys.all, "notifications"] }),
  });
}

export function useInbox(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...pipelineKeys.requests(), "list", "inbox"],
    queryFn: () => api.pipelineRequests.inbox(),
    enabled,
  });
}

export function useReturnRequest(id: string) {
  const api = useApi();
  return useRequestMutation(id, (notes: string) => api.pipelineRequests.returnToTeam(id, notes));
}

export function useResubmit(id: string) {
  const api = useApi();
  return useRequestMutation<void>(id, () => api.pipelineRequests.resubmit(id));
}

export function useCompleteTask(id: string) {
  const api = useApi();
  return useRequestMutation(id, (team: PipelineTeam) => api.pipelineRequests.complete(id, team));
}

/** Take a team's task (with the day it should be done by), or put it back with `leave`. */
export function useTakeTask(id: string) {
  const api = useApi();
  return useRequestMutation(id, ({ team, expectedOn, leave }: { team: PipelineTeam; expectedOn?: string | null; leave?: boolean }) =>
    leave ? api.pipelineRequests.leave(id, team) : api.pipelineRequests.take(id, team, expectedOn ?? null),
  );
}

export function usePublishRequest(id: string) {
  const api = useApi();
  return useRequestMutation(id, ({ openRegistration = true }: { openRegistration?: boolean } = {}) =>
    api.pipelineRequests.publish(id, openRegistration),
  );
}

export function useUpdateRequestEvent(id: string) {
  const api = useApi();
  return useRequestMutation(id, (body: EventSettingsInput) => api.pipelineRequests.updateEvent(id, body));
}

export function useAmendRequest(id: string) {
  const api = useApi();
  return useRequestMutation(id, (body: AmendRequestInput) => api.pipelineRequests.amend(id, body));
}

export function useReopenTask(id: string) {
  const api = useApi();
  return useRequestMutation(id, ({ team, reason }: { team: PipelineTeam; reason: string }) =>
    api.pipelineRequests.reopenTask(id, team, reason),
  );
}

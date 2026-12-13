"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/client";
import type { CreateBonusPayload, UpdateBonusPayload } from "@/lib/api-types";
import { isCustomEvent } from "@/lib/event-lifecycle";

const OPTIONS_STALE_MS = 5 * 60 * 1000;

export const pointsKeys = {
  all: ["bonuses"] as const,
  list: (eventId?: number) => [...pointsKeys.all, "list", eventId ?? "all"] as const,
  detail: (id: string) => [...pointsKeys.all, "detail", id] as const,
  actions: ["give-options", "actions"] as const,
  departments: ["give-options", "departments"] as const,
  members: ["give-options", "members"] as const,
  events: ["give-options", "events"] as const,
};

/** Every bonus, newest first, or only the ones linked to `eventId`. */
export function useBonuses(eventId?: number) {
  const api = useApi();
  return useQuery({
    queryKey: pointsKeys.list(eventId),
    queryFn: () => api.bonuses.list(eventId ? { eventId } : undefined),
  });
}

export function useBonus(id: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: pointsKeys.detail(id ?? ""),
    queryFn: () => api.bonuses.get(id ?? ""),
    enabled: id !== null,
  });
}

/** The values list, departments, members and events the sheet picks from. Loaded once, shared. */
export function useGiveOptions(enabled = true) {
  const api = useApi();
  const actions = useQuery({ queryKey: pointsKeys.actions, queryFn: () => api.actions.all(), staleTime: OPTIONS_STALE_MS, enabled });
  const departments = useQuery({
    queryKey: pointsKeys.departments,
    queryFn: () => api.departments.list(),
    staleTime: OPTIONS_STALE_MS,
    enabled,
  });
  const members = useQuery({ queryKey: pointsKeys.members, queryFn: () => api.members.list(), staleTime: OPTIONS_STALE_MS, enabled });
  const events = useQuery({
    queryKey: pointsKeys.events,
    // Real events only: the old points-only rows are bonuses now.
    queryFn: async () => (await api.events.list()).filter((e) => !isCustomEvent(e)),
    staleTime: OPTIONS_STALE_MS,
    enabled,
  });
  return { actions, departments, members, events };
}

export function useSaveBonus() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: CreateBonusPayload | UpdateBonusPayload }) =>
      id ? api.bonuses.update(id, body as UpdateBonusPayload) : api.bonuses.create(body as CreateBonusPayload),
    onSuccess: () => client.invalidateQueries({ queryKey: pointsKeys.all }),
  });
}

export function useDeleteBonus() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.bonuses.remove(id),
    onSuccess: () => client.invalidateQueries({ queryKey: pointsKeys.all }),
  });
}

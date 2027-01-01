"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useAccess } from "@/hooks/use-access";
import { useProjectsEnabled } from "@/hooks/use-project-gallery";
import type { AdminProject, ProjectStatus } from "@/lib/api-types";
import { useApi } from "@/lib/api/client";

export type ProjectListParams = {
  status?: ProjectStatus;
  hidden?: boolean;
  event_id?: number;
  search?: string;
  page?: number;
  page_size?: number;
};

const projectKeys = {
  all: ["projects"] as const,
  list: (params: ProjectListParams) => ["projects", "list", params] as const,
  detail: (id: string) => ["projects", "detail", id] as const,
  stats: ["projects", "stats"] as const,
  events: (search: string) => ["projects", "events", search] as const,
};

export function useProjects(params: ProjectListParams, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: projectKeys.list(params),
    queryFn: () => api.projects.list(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** How many projects wait for a decision from someone who can give one. */
export function useWaitingProjects(): number {
  const { can } = useAccess();
  const on = useProjectsEnabled();
  const query = useProjects({ status: "pending", page_size: 1 }, on && (can("projects.review") || can("projects.review_all")));
  return on ? (query.data?.meta.total ?? 0) : 0;
}

export function useProject(id: string) {
  const api = useApi();
  return useQuery({ queryKey: projectKeys.detail(id), queryFn: () => api.projects.get(id) });
}

export function useProjectStats() {
  const api = useApi();
  return useQuery({ queryKey: projectKeys.stats, queryFn: () => api.projects.stats() });
}

export function useProjectEvents(search = "", enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: projectKeys.events(search),
    queryFn: () => api.projects.events(search || undefined),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSetProjectIntake() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, accepts }: { eventId: number; accepts: boolean }) => api.projects.setIntake(eventId, accepts),
    onSuccess: () => client.invalidateQueries({ queryKey: ["projects", "events"] }),
  });
}

/** A change to one project. Each returns the project as it is now, and moves it between the lists. */
export function useProjectChange(id: string) {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (change: ProjectChange): Promise<AdminProject> => {
      switch (change.kind) {
        case "approve":
          return api.projects.approve(id, change.version);
        case "reject":
          return api.projects.reject(id, change.version, change.reason);
        case "hidden":
          return api.projects.setHidden(id, change.hidden);
        case "featured":
          return api.projects.setFeatured(id, change.featured);
      }
    },
    onSuccess: (project) => {
      client.setQueryData(projectKeys.detail(id), project);
      void client.invalidateQueries({ queryKey: ["projects", "list"] });
      void client.invalidateQueries({ queryKey: projectKeys.stats });
    },
    // The project may have changed under the reader: show them how it stands.
    onError: () => client.invalidateQueries({ queryKey: projectKeys.detail(id) }),
  });
}

export type ProjectChange =
  | { kind: "approve"; version: number }
  | { kind: "reject"; version: number; reason: string }
  | { kind: "hidden"; hidden: boolean }
  | { kind: "featured"; featured: boolean };

export function useDeleteProject(id: string) {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api.projects.remove(id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["projects", "list"] });
      void client.invalidateQueries({ queryKey: projectKeys.stats });
    },
  });
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/client";
import type {
  CreatePointRequestPayload,
  PointRequestStatus,
  ReviewPointRequestPayload,
} from "@/lib/api-types";
import { pointsKeys } from "./use-points";

export const pointRequestKeys = {
  all: ["point-requests"] as const,
  list: (params?: { status?: PointRequestStatus; semester?: number; mine?: boolean }) =>
    [...pointRequestKeys.all, "list", params ?? {}] as const,
  detail: (id: string) => [...pointRequestKeys.all, "detail", id] as const,
};

export function usePointRequests(
  params?: { status?: PointRequestStatus; semester?: number; mine?: boolean },
  enabled = true,
) {
  const api = useApi();
  return useQuery({
    queryKey: pointRequestKeys.list(params),
    queryFn: () => api.pointRequests.list(params),
    enabled,
  });
}

export function useCreatePointRequest() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePointRequestPayload) => api.pointRequests.create(payload),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: pointRequestKeys.all });
    },
  });
}

export function useApprovePointRequest() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, review_note }: { id: string; review_note?: string | null }) => {
      const body: ReviewPointRequestPayload = { review_note: review_note ?? null };
      return api.pointRequests.approve(id, body);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: pointRequestKeys.all });
      client.invalidateQueries({ queryKey: pointsKeys.all });
    },
  });
}

export function useRejectPointRequest() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, review_note }: { id: string; review_note?: string | null }) => {
      const body: ReviewPointRequestPayload = { review_note: review_note ?? null };
      return api.pointRequests.reject(id, body);
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: pointRequestKeys.all });
    },
  });
}

export function useWithdrawPointRequest() {
  const api = useApi();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.pointRequests.withdraw(id),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: pointRequestKeys.all });
    },
  });
}

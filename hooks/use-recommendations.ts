import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/api/client";
import type { CreateEventRecommendationPayload } from "@/lib/api-types";
import { submissionKeys } from "@/hooks/use-submissions";

export const recommendationKeys = {
  all: ["event-recommendations"] as const,
  byEvent: (eventId: number) => [...recommendationKeys.all, eventId] as const,
};

export function useEventRecommendations(eventId: number, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: recommendationKeys.byEvent(eventId),
    queryFn: () => api.events.recommendations(eventId),
    enabled: enabled && Number.isFinite(eventId) && eventId > 0,
  });
}

export function useRecommendMember(eventId: number) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEventRecommendationPayload) => api.events.recommend(eventId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recommendationKeys.byEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: submissionKeys.byEvent(eventId) });
    },
  });
}

export function useRemoveRecommendation(eventId: number) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: number) => api.events.removeRecommendation(eventId, memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recommendationKeys.byEvent(eventId) });
      void queryClient.invalidateQueries({ queryKey: submissionKeys.byEvent(eventId) });
    },
  });
}

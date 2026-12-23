import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/api/client";
import type { AcceptSubmissionPayload } from "@/lib/api-types";

export const submissionKeys = {
  all: ["submissions"] as const,
  byEvent: (eventId: number) => [...submissionKeys.all, "event", eventId] as const,
};

export function useSubmissions(eventId: number) {
  const api = useApi();
  return useQuery({
    queryKey: submissionKeys.byEvent(eventId),
    queryFn: () => api.submissions.list(eventId),
    enabled: Number.isFinite(eventId) && eventId > 0,
  });
}

export function useAcceptSubmissions() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AcceptSubmissionPayload[]) => api.submissions.accept(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: submissionKeys.all }),
  });
}

export function useResetEmailSent(eventId: number) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => api.submissions.resetEmailSent(eventId, ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: submissionKeys.byEvent(eventId) }),
  });
}

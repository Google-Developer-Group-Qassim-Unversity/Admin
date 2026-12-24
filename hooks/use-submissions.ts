import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/api/client";
import type { AcceptSubmissionPayload, Submission } from "@/lib/api-types";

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
    // The answer shows on the row at once; a refusal puts it back.
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: submissionKeys.all });
      const before = queryClient.getQueriesData<Submission[]>({ queryKey: submissionKeys.all });
      const answers = new Map(payload.map((p) => [p.submission_id, p.is_accepted]));
      queryClient.setQueriesData<Submission[]>({ queryKey: submissionKeys.all }, (list) =>
        list?.map((s) => (answers.has(s.submission_id) ? { ...s, is_accepted: answers.get(s.submission_id)! } : s)),
      );
      return { before };
    },
    onError: (_error, _payload, context) => context?.before.forEach(([key, list]) => queryClient.setQueryData(key, list)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: submissionKeys.all }),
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

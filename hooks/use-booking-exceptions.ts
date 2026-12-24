import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { pipelineKeys } from "@/hooks/use-pipeline";
import { useApi } from "@/lib/api/client";
import type { AskExceptionInput } from "@/lib/pipeline-types";

/** Late bookings: the reader's own departments' requests, or everyone's for whoever may answer them. */
export function useBookingExceptions({ pending = false }: { pending?: boolean } = {}, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...pipelineKeys.all, "exceptions", { pending }],
    queryFn: () => api.bookingExceptions.list({ pending }),
    enabled,
  });
}

/** An answer can hold a day, so everything of the pipeline's refetches after any of these. */
function useExceptionMutation<V, R>(fn: (vars: V) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: pipelineKeys.all }),
  });
}

export function useAskException() {
  const api = useApi();
  return useExceptionMutation((body: AskExceptionInput) => api.bookingExceptions.ask(body));
}

export function useAnswerException() {
  const api = useApi();
  return useExceptionMutation(({ id, approve, note }: { id: string; approve: boolean; note?: string }) =>
    api.bookingExceptions.answer(id, { approve, note: note?.trim() || null }),
  );
}

export function useWithdrawException() {
  const api = useApi();
  return useExceptionMutation((id: string) => api.bookingExceptions.withdraw(id));
}

import { useMutation } from "@tanstack/react-query";
import { useApi } from "@/lib/api/client";
import type { CustomEmailRequest, CustomEmailTestRequest } from "@/lib/api-types";

export function useSendCustomEmail() {
  const api = useApi();
  return useMutation({
    mutationFn: ({
      eventId,
      payload,
    }: {
      eventId: number;
      payload: CustomEmailRequest;
    }) => api.emails.custom(eventId, payload),
  });
}

export function useSendCustomEmailTest() {
  const api = useApi();
  return useMutation({
    mutationFn: ({
      eventId,
      payload,
    }: {
      eventId: number;
      payload: CustomEmailTestRequest;
    }) => api.emails.customTest(eventId, payload),
  });
}

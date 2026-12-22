import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useApi } from "@/lib/api/client";
import { submissionKeys } from "./use-submissions";

export function useSendAcceptance() {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      eventId,
      subject,
      htmlContent,
    }: {
      eventId: number;
      subject: string;
      htmlContent: string;
    }) => api.emails.sendAcceptanceBlasts(eventId, subject, htmlContent),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: submissionKeys.all });
    },
  });
}

export function useSendAcceptanceTest() {
  const api = useApi();
  return useMutation({
    mutationFn: ({
      subject,
      htmlContent,
      emails,
    }: {
      subject: string;
      htmlContent: string;
      emails: string[];
    }) => api.emails.sendAcceptanceTestBlasts(subject, htmlContent, emails),
  });
}
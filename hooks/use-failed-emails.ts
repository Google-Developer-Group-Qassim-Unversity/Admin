import { useQuery } from "@tanstack/react-query";

import { sendKeys } from "@/hooks/use-email-sends";
import { useApi } from "@/lib/api/client";
import type { Send } from "@/lib/api-types";
import { failedSends } from "@/lib/failed-sends";

const NONE: Send[] = [];

/** Sends that did not reach everyone in the last week, newest first, from the newest page of sends. */
export function useFailedEmails(enabled: boolean): Send[] {
  const api = useApi();
  const { data } = useQuery({
    queryKey: [...sendKeys.all, "failed-recently"],
    queryFn: () => api.emails.sends({}),
    enabled,
    staleTime: 60_000,
    select: (page) => failedSends(page.items),
  });
  return data ?? NONE;
}

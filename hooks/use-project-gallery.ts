import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api/client";

const queryKey = ["settings", "project-gallery"] as const;

/** The switch for the whole project gallery, here and on the website. */
export function useProjectGallerySwitch() {
  const api = useApi();
  return useQuery({ queryKey, queryFn: () => api.projectGallery.get(), staleTime: 30_000 });
}

/** Whether to mention projects at all. False until the switch says otherwise, so nothing flashes into view. */
export function useProjectsEnabled(): boolean {
  return useProjectGallerySwitch().data?.enabled === true;
}

export function useSetProjectGallery() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) => api.projectGallery.set(enabled),
    onSuccess: (state) => queryClient.setQueryData(queryKey, state),
  });
}

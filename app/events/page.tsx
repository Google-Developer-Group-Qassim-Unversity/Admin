import { dehydrate, HydrationBoundary } from "@tanstack/react-query";

import { serverApi } from "@/lib/api/server";
import { getQueryClient } from "@/lib/query-client";
import { eventsPaginatedQuery } from "@/hooks/use-event";
import { EventsContent } from "@/app/events/events-content";
import { LIFECYCLE_VIEWS, type LifecycleView } from "@/app/events/lifecycle-views";

const DEFAULT_PARAMS = { page: 1, pageSize: 12, excludeCustom: true };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const matched = LIFECYCLE_VIEWS.find((v) => v.id === view);
  const initialView: LifecycleView = matched?.id ?? "all";

  const api = await serverApi();
  const queryClient = getQueryClient();
  await queryClient.prefetchQuery(
    eventsPaginatedQuery(api, {
      ...DEFAULT_PARAMS,
      status: matched?.query.status,
      phase: matched?.query.phase,
    }),
  );

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <EventsContent initialView={initialView} />
    </HydrationBoundary>
  );
}

"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RowsSkeleton } from "@/components/gdg";
import { GivePointsSheet } from "@/components/points/give-points-sheet";
import { PointsLog } from "@/components/points/points-log";
import { useAccess } from "@/hooks/use-access";
import { useBonuses, useGiveOptions } from "@/hooks/use-points";
import { firstAccessiblePointsRoute } from "@/lib/point-requests";

/**
 * The Points log: every bonus, with or without an event. `?give=1` opens the
 * Give points sheet (the header button, the command palette, old
 * /points/create links); `?bonus=<id>` opens one bonus in it.
 *
 * Staff who open `/points` without `points.custom` (e.g. `points.request`
 * holders) are redirected straight to their first accessible Points tab
 * without calling `GET /bonuses`.
 */
export default function PointsPage() {
  // useSearchParams needs a Suspense boundary to prerender.
  return (
    <React.Suspense>
      <PointsLogPage />
    </React.Suspense>
  );
}

function PointsLogPage() {
  const t = useTranslations("pointsLog");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { access, can, isLoading: isAccessLoading } = useAccess();
  const canViewLog = !isAccessLoading && can("points.custom");

  React.useEffect(() => {
    if (isAccessLoading || can("points.custom")) return;
    const target = firstAccessiblePointsRoute(access);
    if (target !== "/points") {
      router.replace(target);
    }
  }, [access, can, isAccessLoading, router]);

  const bonusId = params.get("bonus");
  const open = canViewLog && (params.get("give") === "1" || bonusId !== null);
  const bonuses = useBonuses(undefined, canViewLog);
  const options = useGiveOptions(canViewLog);

  const go = (query: string) => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });

  if (isAccessLoading || !canViewLog) {
    return (
      <section className="panel" aria-busy="true">
        <RowsSkeleton rows={6} />
      </section>
    );
  }

  const lookupsFailed = options.departments.isError || options.events.isError || options.actions.isError;
  const loading = bonuses.isPending || options.departments.isPending || options.events.isPending || options.actions.isPending;

  return (
    <>
      {bonuses.isError || lookupsFailed ? (
        <Alert variant="destructive">
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <Button
            variant="outline"
            onClick={() => {
              bonuses.refetch();
              options.departments.refetch();
              options.events.refetch();
              options.actions.refetch();
            }}
          >
            {t("retry")}
          </Button>
        </Alert>
      ) : loading ? (
        <section className="panel" aria-busy="true">
          <RowsSkeleton rows={6} />
        </section>
      ) : (
        <PointsLog
          bonuses={bonuses.data ?? []}
          lookups={{ departments: options.departments.data ?? [], events: options.events.data ?? [], actions: options.actions.data ?? [] }}
          onOpen={(id) => go(`bonus=${encodeURIComponent(id)}`)}
          onGive={() => go("give=1")}
        />
      )}
      <GivePointsSheet open={open} onOpenChange={(next) => !next && go("")} bonusId={bonusId} />
    </>
  );
}

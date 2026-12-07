"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RowsSkeleton } from "@/components/najdi";
import { GivePointsSheet } from "@/components/points/give-points-sheet";
import { PointsLog } from "@/components/points/points-log";
import { useBonuses, useGiveOptions } from "@/hooks/use-points";

/**
 * The Points log: every bonus, with or without an event. `?give=1` opens the
 * Give points sheet (the header button, the command palette, old
 * /points/create links); `?bonus=<id>` opens one bonus in it.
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
  const bonusId = params.get("bonus");
  const open = params.get("give") === "1" || bonusId !== null;
  const bonuses = useBonuses();
  const options = useGiveOptions();

  const go = (query: string) => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });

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

"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

/** The raised panel a points list sits in from md up; on a phone too. */
export const POINTS_LIST = "flex flex-col md:bg-card md:border md:border-line md:rounded-xl md:shadow-[var(--e1)]";

/** Placeholder rows in the shape of the real ones. */
export function PointsListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul className={POINTS_LIST} aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="border-line flex min-h-16 items-center gap-3 border-b px-1 py-3 last:border-b-0 md:px-4">
          <Skeleton className="size-10 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** A list that could not be loaded: what failed, and that the server may be down. */
export function PointsLoadError({ message, isServerError }: { message?: string; isServerError?: boolean }) {
  const te = useTranslations("events");
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>{te("loadFailed")}</AlertTitle>
      <AlertDescription>
        {message || te("loadFailedDescription")}
        {isServerError ? <span className="mt-1 block">{te("serverUnavailable")}</span> : null}
      </AlertDescription>
    </Alert>
  );
}

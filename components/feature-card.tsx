import * as React from "react";

import { FloodCard, type FloodTone } from "@/components/flood-card";
import { cn } from "@/lib/utils";

/**
 * The one thing on a page that waits on the reader: what it is at the start,
 * the button that moves it at the end. Where there is no room beside the text
 * the button goes under it, full width.
 */
export function FeatureCard({
  tone = "yellow",
  lead,
  actions,
  children,
  className,
  ...props
}: React.ComponentProps<"section"> & {
  tone?: FloodTone;
  /** An icon tile before the text. */
  lead?: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <FloodCard tone={tone} className={cn("@container", className)} {...props}>
      <div className="flex flex-col gap-4 p-5 @min-[640px]:flex-row @min-[640px]:items-center @min-[640px]:gap-6 @min-[640px]:p-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          {lead}
          <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
        </div>
        <div className="flex flex-col gap-2 *:w-full @min-[640px]:shrink-0 @min-[640px]:items-stretch">{actions}</div>
      </div>
    </FloodCard>
  );
}

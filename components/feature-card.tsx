import * as React from "react";

import { RibbonBand, RibbonLoop } from "@/components/ribbon";
import { cn } from "@/lib/utils";

/**
 * The one thing on a page that waits on the reader, on the dark card, in both
 * themes: what it is at the start, the button that moves it at the end. Where
 * there is no room beside the text the button goes under it, full width.
 */
export function FeatureCard({
  lead,
  actions,
  children,
  className,
  ...props
}: React.ComponentProps<"section"> & {
  /** An icon tile before the text. */
  lead?: React.ReactNode;
  actions: React.ReactNode;
}) {
  return (
    <section className={cn("@container overflow-hidden rounded-4xl bg-[var(--feature)]", className)} {...props}>
      <div className="dark text-foreground">
        <div className="@min-[640px]:hidden">
          <RibbonBand />
        </div>
        <div className="flex flex-col gap-4 px-5 pt-3 pb-5 @min-[640px]:flex-row @min-[640px]:items-center @min-[640px]:gap-5 @min-[640px]:p-6">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            {lead}
            <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
          </div>
          <RibbonLoop className="-my-6 hidden w-26 self-stretch @min-[640px]:block" />
          <div className="flex flex-col gap-2 *:w-full @min-[640px]:shrink-0 @min-[640px]:items-stretch">{actions}</div>
        </div>
      </div>
    </section>
  );
}

import * as React from "react";

import { Faces } from "@/components/flood-card";
import { cn } from "@/lib/utils";

/**
 * Nothing here: the club's faces, what would be here, and the way to fill it.
 * `sleep` when nothing is on, `lost` when it can't be found or opened, `happy`
 * when all is done. `page` stands in for a whole page or a tall card, `row`
 * sits where a list would start, and `line` is one quiet line for a small part
 * of a page that already has faces, or for a search that found nothing.
 */
export function EmptyState({
  size = "row",
  mood = "sleep",
  title,
  children,
  action,
  className,
}: {
  size?: "page" | "row" | "line";
  mood?: React.ComponentProps<typeof Faces>["mood"];
  title?: React.ReactNode;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  if (size === "page") {
    return (
      <div data-slot="empty-state" className={cn("flex w-full flex-col items-center px-6 py-14 text-center", className)}>
        <Faces mood={mood} className="h-20" />
        {title ? <h2 className="mt-6 text-[21px] leading-snug font-extrabold text-balance">{title}</h2> : null}
        {children ? <div className="text-ink-2 mt-1.5 max-w-[44ch] text-[15px] leading-relaxed text-pretty">{children}</div> : null}
        {action ? <div className="mt-6 flex flex-wrap justify-center gap-2.5">{action}</div> : null}
      </div>
    );
  }
  return (
    <div data-slot="empty-state" className={cn("flex min-h-16 flex-wrap items-center gap-x-5 gap-y-3 px-4 sm:px-5 [[data-slot=card]:not([data-flush])_&]:px-0", size === "line" ? "py-4" : "py-6", className)}>
      {size === "row" ? <Faces mood={mood} className="h-12 shrink-0" /> : null}
      <div className="min-w-48 flex-1 text-[15px] text-pretty">
        {title ? <p className="font-bold">{title}</p> : null}
        {children ? <div className="text-ink-2">{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

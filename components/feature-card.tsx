import * as React from "react";

import { RibbonBand } from "@/components/najdi";
import { cn } from "@/lib/utils";

/** Google's ribbon in one loop, for a wide feature card. It has a column of its own, so it never runs behind text. */
function RibbonLoop({ className }: { className?: string }) {
  const id = React.useId();
  return (
    <span aria-hidden="true" className={cn("pointer-events-none relative shrink-0 ltr:-scale-x-100", className)}>
    <svg viewBox="0 0 120 158" preserveAspectRatio="xMidYMid slice" fill="none" className="absolute inset-0 size-full overflow-visible">
      <defs>
        <linearGradient id={id} x1="120" x2="0" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--r1)" />
          <stop offset=".3" stopColor="var(--r2)" />
          <stop offset=".52" stopColor="var(--r3)" />
          <stop offset=".7" stopColor="var(--r4)" />
          <stop offset=".86" stopColor="var(--r5)" />
          <stop offset="1" stopColor="var(--r6)" />
        </linearGradient>
      </defs>
      <path
        d="M106 -40 C 116 40, 80 46, 58 52 C 24 62, 24 104, 52 104 C 82 104, 80 60, 48 66 C 18 72, 8 130, 0 210"
        stroke={`url(#${id})`}
        strokeWidth="13"
      />
    </svg>
    </span>
  );
}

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

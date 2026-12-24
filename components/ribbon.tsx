import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Google's ribbon. `d` is drawn in a `box` of [width, height] for Arabic and
 * mirrored in English. Blue is at the start of the line, yellow at the end.
 * Keep it out from behind text.
 */
export function Ribbon({ d, box: [width, height], stroke, className }: { d: string; box: [number, number]; stroke: number; className?: string }) {
  const id = React.useId();
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      className={cn("pointer-events-none ltr:-scale-x-100", className)}
    >
      <defs>
        <linearGradient id={id} x1={width} x2="0" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--r1)" />
          <stop offset=".3" stopColor="var(--r2)" />
          <stop offset=".52" stopColor="var(--r3)" />
          <stop offset=".7" stopColor="var(--r4)" />
          <stop offset=".86" stopColor="var(--r5)" />
          <stop offset="1" stopColor="var(--r6)" />
        </linearGradient>
      </defs>
      <path d={d} stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="round" />
    </svg>
  );
}

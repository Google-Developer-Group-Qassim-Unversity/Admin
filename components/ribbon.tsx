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

/** The ribbon in a strip of its own, across the top of a card. */
export function RibbonBand() {
  return (
    <Ribbon
      box={[640, 40]}
      stroke={11}
      d="M660 -14 C 580 34, 500 36, 410 20 S 250 2, 170 20 S 40 38, -20 6"
      className="block h-9 w-full"
    />
  );
}

/** The ribbon in one loop, in a column of its own beside the text of a wide card. */
export function RibbonLoop({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative shrink-0", className)}>
      <Ribbon
        box={[120, 158]}
        stroke={13}
        d="M106 -40 C 116 40, 80 46, 58 52 C 24 62, 24 104, 52 104 C 82 104, 80 60, 48 66 C 18 72, 8 130, 0 210"
        className="absolute inset-0 size-full overflow-visible"
      />
    </span>
  );
}

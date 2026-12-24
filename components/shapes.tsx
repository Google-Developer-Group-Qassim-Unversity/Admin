import * as React from "react";

import { cn } from "@/lib/utils";

/** The four-pointed star from the club's posters. Drawn around 0,0. */
const STAR = "M0-100Q14-14 100 0 14 14 0 100-14 14-100 0-14-14 0-100Z";

/**
 * The club's own shapes: the logo's bars, the posters' arches, the ring and the
 * star. Drawn in a 200×250 box, shown whole in whatever frame they are put in.
 */
const SHAPES: React.ReactNode[] = [
  <g key="bars" fill="none" stroke="var(--shape)" strokeWidth="34" strokeLinecap="round">
    <path d="M84 72 30 125" />
    <path d="M30 125l54 53" stroke="var(--shape-2)" />
    <path d="M116 72l54 53" stroke="var(--shape-2)" />
    <path d="M170 125l-54 53" />
  </g>,
  <g key="arches" fill="none" strokeWidth="30">
    <path d="M29 260V140a71 71 0 0 1 142 0v120" stroke="var(--shape)" />
    <path d="M73 260V140a27 27 0 0 1 54 0v120" stroke="var(--shape-2)" />
  </g>,
  <g key="ring">
    <circle cx="100" cy="125" r="66" fill="none" stroke="var(--shape)" strokeWidth="34" />
    <circle cx="100" cy="125" r="20" fill="var(--shape-2)" />
  </g>,
  <g key="star">
    <path transform="translate(100 125) scale(.86)" d={STAR} fill="var(--shape)" />
    <circle cx="166" cy="54" r="16" fill="var(--shape-2)" />
  </g>,
];

const PAINT = [
  { ground: "#4285f4", shape: "#ffffff", second: "#fbbc04" },
  { ground: "#ea4335", shape: "#ffffff", second: "#fbbc04" },
  { ground: "#fbbc04", shape: "#17181c", second: "#ffffff" },
  { ground: "#34a853", shape: "#ffffff", second: "#17181c" },
] as const;

/** The colour of a department's tile, for the ground behind its other pictures. */
export const tileColour = (seed?: number | null) => PAINT[Math.abs(seed ?? 0) % 4].ground;

/**
 * A department's tile: one of the club's shapes on one of Google's colours.
 * The same number always gives the same tile, so a department keeps its own.
 */
export function ShapeTile({ seed = 0, lifted, className }: { seed?: number | null; /** Leaves the bottom free for a label. */ lifted?: boolean; className?: string }) {
  const n = Math.abs(seed ?? 0);
  const paint = PAINT[n % 4];
  // The arch stands on the ground; the others float in the middle.
  const shape = (n + Math.floor(n / 4)) % 4;
  const style = { background: paint.ground, "--shape": paint.shape, "--shape-2": paint.second } as React.CSSProperties;
  return (
    <span aria-hidden="true" className={cn("block overflow-hidden", className)} style={style}>
      <svg viewBox="0 0 200 250" preserveAspectRatio={shape === 1 ? "xMidYMax meet" : "xMidYMid meet"} className="block size-full">
        <g transform={lifted ? "translate(26 -12) scale(.74)" : undefined}>{SHAPES[shape]}</g>
      </svg>
    </span>
  );
}

/** The four shapes in a row, for a rare moment: nothing left to do, nothing here yet, the attendance screen. */
export function ShapeRow({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 grid-cols-4 gap-[4%]", className)}>
      {[4, 5, 6, 7].map((seed) => (
        <ShapeTile key={seed} seed={seed} className="aspect-square rounded-[22%]" />
      ))}
    </span>
  );
}

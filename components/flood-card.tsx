import * as React from "react";

import { cn } from "@/lib/utils";

export type FloodTone = "yellow" | "red" | "blue" | "green";

/**
 * The painted card: the one thing on a page that asks for something, flooded
 * with the colour of its state. Inside it every token (`text-ink-2`,
 * `bg-surface-2`, a Button) already reads right, in both themes, so nothing
 * inside needs a colour of its own (see `.flood` in globals.css).
 */
export function FloodCard({
  tone = "yellow",
  as: Tag = "section",
  className,
  ...props
}: React.ComponentProps<"section"> & { tone?: FloodTone; as?: "section" | "div" | "li" }) {
  const Comp = Tag as "section";
  return <Comp data-tone={tone} className={cn("flood relative isolate overflow-hidden rounded-4xl", className)} {...props} />;
}

/** The four-pointed spark from the club's posters. Drawn around 0,0. */
const SPARK = "M0-20Q3-3 20 0 3 3 0 20-3 3-20 0-3-3 0-20Z";

/**
 * The ribbon in white, in its loop, with a spark: the club's own drawing. Only
 * on the large yellow card at the top of home and points, and at sign-in.
 */
export function LoopArt({ className }: { className?: string }) {
  const id = React.useId();
  return (
    <svg aria-hidden="true" viewBox="0 0 260 280" fill="none" preserveAspectRatio="xMidYMid slice" className={cn("pointer-events-none overflow-visible ltr:-scale-x-100", className)}>
      <defs>
        <linearGradient id={id} x1="260" y1="0" x2="0" y2="280" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" />
          <stop offset=".55" stopColor="#fffbe8" />
          <stop offset="1" stopColor="#fff" stopOpacity=".5" />
        </linearGradient>
      </defs>
      <g style={{ filter: "drop-shadow(0 12px 14px rgba(140,60,0,.28))" }}>
        <path
          pathLength={1}
          className="animate-ribbon"
          d="M226 -44C232 30 206 92 150 98 70 106 40 214 116 220 190 226 196 118 124 122"
          stroke={`url(#${id})`}
          strokeWidth="25"
          strokeLinecap="round"
        />
      </g>
      {/* The end passes over the start: its own shadow keeps the crossing readable. */}
      <g style={{ filter: "drop-shadow(0 7px 6px rgba(120,50,0,.42))" }}>
        <path
          pathLength={1}
          className="animate-ribbon"
          style={{ "--delay": "560ms" } as React.CSSProperties}
          d="M124 122C52 126 20 214-34 262"
          stroke={`url(#${id})`}
          strokeWidth="25"
          strokeLinecap="round"
        />
      </g>
      <path transform="translate(212 178) scale(1.25)" d={SPARK} fill="#fff" />
      <path transform="translate(58 62) scale(.62)" d={SPARK} fill="#fff" />
      <circle cx="238" cy="226" r="7" fill="#101114" />
      <circle cx="30" cy="104" r="5" fill="#ea4335" />
    </svg>
  );
}

/** The same drawing lying down, for the head of a card on a phone. */
export function LoopArtWide({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 340 112" fill="none" preserveAspectRatio="xMidYMid slice" className={cn("pointer-events-none overflow-visible ltr:-scale-x-100", className)}>
      <path
        pathLength={1}
        className="animate-ribbon"
        style={{ filter: "drop-shadow(0 8px 9px rgba(196,104,0,.28))" }}
        d="M366 22C300 14 250 44 196 40 132 36 96 92 142 96 188 100 190 44 138 46 84 48 50 96-26 84"
        stroke="#fffdf2"
        strokeWidth="15"
        strokeLinecap="round"
      />
      <path transform="translate(236 84) scale(.72)" d={SPARK} fill="#fff" />
      <path transform="translate(64 28) scale(.42)" d={SPARK} fill="#fff" />
      <circle cx="286" cy="76" r="4.5" fill="#101114" />
      <circle cx="28" cy="46" r="3.5" fill="#ea4335" />
    </svg>
  );
}

/** The club's four faces. `happy` when all is done, `sleep` when nothing is on, `lost` when a page isn't there. */
export function Faces({ mood = "happy", className }: { mood?: "happy" | "sleep" | "lost"; className?: string }) {
  const at = {
    happy: [[38, 66, 0], [84, 40, 0], [132, 64, 0], [86, 92, 0]],
    sleep: [[36, 86, -10], [92, 88, 0], [148, 88, 8], [204, 88, 14]],
    lost: [[36, 86, 0], [92, 86, 0], [148, 86, 0], [230, 60, 14]],
  }[mood];
  const mouth = { happy: "M-9 5q9 9 18 0", sleep: "M-6 8h12", lost: "M-5 9q5-3 10-1" }[mood];
  const width = { happy: 170, sleep: 250, lost: 268 }[mood];
  const fills = ["#4285f4", "#ea4335", "#ffb700", "#34a853"];
  return (
    <svg viewBox={`0 0 ${width} 128`} aria-hidden="true" className={cn("overflow-visible", className)}>
      {at.map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`} stroke="#101114" fill="none" strokeLinecap="round">
          <circle r="34" fill={fills[i]} stroke="none" />
          <ellipse cx="-10" cy="-20" rx="13" ry="6" fill="#fff" opacity=".22" stroke="none" transform="rotate(-24 -10 -20)" />
          {mood === "sleep" ? (
            <path d="M-15-5q5 5 10 0M5-5q5 5 10 0" strokeWidth="3" />
          ) : (
            <>
              <circle cx="-10" cy="-5" r="3.6" fill="#101114" stroke="none" />
              <circle cx="10" cy="-5" r="3.6" fill="#101114" stroke="none" />
            </>
          )}
          <path d={mouth} strokeWidth="3.4" />
        </g>
      ))}
    </svg>
  );
}

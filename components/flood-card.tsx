import * as React from "react";

import { cn } from "@/lib/utils";

export type FloodTone = "yellow" | "red" | "blue" | "green";

/**
 * A block: a flat ground in the colour of a state, for the one thing on a page
 * that asks for something. Inside it every token (`text-ink-2`, `bg-surface-2`,
 * a Button) already reads right, in both themes, so nothing inside needs a
 * colour of its own (see `.flood` in globals.css).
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

// TEMP until event-flow lands: components/journey.tsx still imports these.
export function LoopArt(_: { className?: string }) {
  return null;
}
export function LoopArtWide(_: { className?: string }) {
  return null;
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
  const fills = ["#4285f4", "#ea4335", "#fbbc04", "#34a853"];
  return (
    <svg viewBox={`0 0 ${width} 128`} aria-hidden="true" className={cn("overflow-visible", className)}>
      {at.map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`} stroke="#17181c" fill="none" strokeLinecap="round">
          <circle r="34" fill={fills[i]} stroke="none" />
          {mood === "sleep" ? (
            <path d="M-15-5q5 5 10 0M5-5q5 5 10 0" strokeWidth="3" />
          ) : (
            <>
              <circle cx="-10" cy="-5" r="3.6" fill="#17181c" stroke="none" />
              <circle cx="10" cy="-5" r="3.6" fill="#17181c" stroke="none" />
            </>
          )}
          <path d={mouth} strokeWidth="3.4" />
        </g>
      ))}
    </svg>
  );
}

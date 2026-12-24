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

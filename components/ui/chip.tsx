import * as React from "react";
import { Slot } from "radix-ui";

import { FILL, SOFT, type Tone } from "@/components/gdg";
import { FOCUS } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/**
 * A word or two about something: its state, its kind, how many. `tone` is the
 * state (see `gdg.tsx`); `outline` is for a kind with no state, `ink` for the
 * one that stands out. With `dot` it says the state in colour too. A chip is
 * read, not pressed, unless `asChild` makes it a link.
 */
export function Chip({
  tone = "neutral",
  dot = false,
  size = "default",
  asChild = false,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { tone?: Tone | "outline" | "ink"; dot?: boolean; size?: "default" | "sm"; asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";
  return (
    <Comp
      data-slot="chip"
      className={cn(
        "inline-flex w-fit max-w-full shrink-0 items-center gap-1.5 rounded-full leading-none font-bold whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0",
        size === "sm" ? "h-[22px] px-2 text-[12px]" : "h-[26px] px-2.5 text-[13px]",
        tone === "outline" ? "text-ink-2 inset-ring-line-strong inset-ring-[1.5px]" : tone === "ink" ? "bg-primary text-primary-foreground" : SOFT[tone],
        asChild && cn(FOCUS, "cursor-pointer underline-offset-2 hover:underline"),
        className,
      )}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {dot ? <span aria-hidden="true" className={cn("size-[7px] shrink-0 rounded-full", tone === "outline" || tone === "ink" ? "bg-ink-3" : FILL[tone])} /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}

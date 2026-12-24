"use client";

import * as React from "react";
import { createPortal } from "react-dom";

import { FloodCard, type FloodTone } from "@/components/flood-card";
import { cn } from "@/lib/utils";

/** The place at the foot of the event's header where its page puts what it waits for. */
export const EventActionSlotContext = React.createContext<HTMLElement | null>(null);

/**
 * What the event waits for, and the button that does it. It sits inside the
 * event's header, under the line of stages; a page without that header shows
 * it as a block of its own.
 */
export function EventAction({
  id,
  tone = "yellow",
  title,
  hint,
  actions,
  children,
}: {
  id: string;
  tone?: FloodTone;
  title: React.ReactNode;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  /** More about it, under the title and the button. */
  children?: React.ReactNode;
}) {
  const slot = React.useContext(EventActionSlotContext);
  const body = (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3.5">
        <div className="min-w-0 flex-1 basis-60">
          <h2 id={id} className="text-[20px] leading-snug font-bold text-balance sm:text-[22px]">
            {title}
          </h2>
          {hint ? <p className="text-ink-2 mt-0.5 text-[15px] text-pretty">{hint}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2 empty:hidden max-sm:w-full max-sm:[&>*:not([data-size=icon])]:flex-1">{actions}</div> : null}
      </div>
      {children}
    </>
  );
  const shape = "flex flex-col gap-3 px-4 py-4 sm:px-7 sm:py-5";
  return slot ? (
    createPortal(
      <section data-event-action="" aria-labelledby={id} className={cn(shape, "border-line border-t")}>
        {body}
      </section>,
      slot,
    )
  ) : (
    <FloodCard tone={tone} aria-labelledby={id} className={shape}>
      {body}
    </FloodCard>
  );
}

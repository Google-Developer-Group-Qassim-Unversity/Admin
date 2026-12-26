import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The white ground things sit on. `flush` has no padding of its own, for rows
 * that run to its edges; they can lay themselves out by its width (`@lg:`).
 * `link` answers the pointer, for a card that is itself the way in: the link
 * inside covers it with `after:absolute after:inset-0`. `lit` is the card at the
 * head of a page that says where you are (an event, your department): the
 * canvas's light falls on it. The one card that asks for something is a `FloodCard`.
 */
export function Card<T extends "section" | "div" | "ul" | "li" | "article" | "header" | "aside" | "dl" | "nav" = "section">({
  as,
  flush = false,
  link = false,
  lit = false,
  className,
  ...props
}: Omit<React.ComponentProps<T>, "as"> & { as?: T; flush?: boolean; link?: boolean; lit?: boolean }) {
  const Comp = (as ?? "section") as React.ElementType;
  return (
    <Comp
      data-slot="card"
      data-flush={flush || undefined}
      className={cn(
        "bg-card border-line border shadow-[var(--e1)]",
        lit ? "rounded-4xl [background-image:var(--hdr)]" : "rounded-xl",
        flush ? "@container overflow-hidden" : "p-4 sm:p-6",
        link && "has-[a:hover]:border-line-strong relative transition-[box-shadow,border-color] duration-200 has-[a:hover]:shadow-[var(--e2)]",
        className,
      )}
      {...props}
    />
  );
}

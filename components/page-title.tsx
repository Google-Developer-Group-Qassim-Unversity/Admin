"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The place in the top bar where the page's title goes on wide screens. Null outside the app frame. */
export const TitleSlotContext = React.createContext<HTMLElement | null>(null);

/**
 * The page's one `h1`. On wide screens it sits in the top bar, next to the
 * search, so the page starts with its content; on phones and tablets it opens
 * the page. Both copies exist and CSS shows one, so only one is ever read out.
 */
export function PageTitle({
  title,
  back,
  className,
}: {
  title: React.ReactNode;
  /** Where the arrow before the title goes, for a page inside another one. */
  back?: { href: string; label: string };
  className?: string;
}) {
  const slot = React.useContext(TitleSlotContext);
  const arrow = back ? (
    <Button asChild variant="ghost" size="icon" className="-ms-2 shrink-0">
      <Link href={back.href} aria-label={back.label} title={back.label}>
        <ArrowLeft className="size-5 rtl:-scale-x-100" />
      </Link>
    </Button>
  ) : null;

  return (
    <>
      {slot
        ? createPortal(
            <div className="flex min-w-0 items-center gap-1 max-lg:hidden">
              {arrow}
              <h1 className="line-clamp-2 text-[25px] leading-[1.2] font-extrabold">{title}</h1>
            </div>,
            slot,
          )
        : null}
      <div className={cn("flex min-w-0 items-start gap-1", slot && "lg:hidden", className)}>
        {arrow}
        <h1 className="min-h-11 content-center text-[26px] leading-[1.35] font-extrabold text-balance">{title}</h1>
      </div>
    </>
  );
}

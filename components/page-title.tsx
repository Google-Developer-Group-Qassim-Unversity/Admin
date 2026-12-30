import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { FOCUS } from "@/components/ui/styles";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

/** The page's one `h1`, with the arrow back for a page inside another one. */
export function PageTitle({ title, back, className }: { title: React.ReactNode; back?: { href: string; label: string }; className?: string }) {
  return (
    <div className={cn("flex min-w-0 items-start gap-1", className)}>
      {back ? (
        <IconButton asChild label={back.label} className="-ms-2">
          <Link href={back.href}>
            <ArrowLeft className="size-5 rtl:-scale-x-100" />
          </Link>
        </IconButton>
      ) : null}
      <h1 className="min-h-11 min-w-0 content-center text-[28px] leading-[1.3] font-black text-balance lg:text-[32px]">{title}</h1>
    </div>
  );
}

/** The way back, above a page that carries its own title (an event). */
export function PageBack({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cn(FOCUS, "text-ink-2 hover:text-foreground group/back inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg text-[15px] font-bold transition-colors")}>
      <ArrowLeft className="size-[18px] transition-transform duration-200 group-hover/back:-translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover/back:translate-x-0.5" aria-hidden="true" />
      {label}
    </Link>
  );
}

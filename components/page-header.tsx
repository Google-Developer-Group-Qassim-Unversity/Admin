import * as React from "react";

import { PageTitle } from "@/components/page-title";
import { cn } from "@/lib/utils";

/** The column a page of the console sits in: the same width everywhere, so nothing shifts from one page to the next. */
export function Page({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto flex w-full max-w-[1280px] flex-col gap-6 lg:mx-0", className)} {...props} />;
}

/**
 * The head of every top-level page: its title, and its actions across from it.
 * The main action comes last, so it lands at the edge. `description` is only
 * for what someone would get wrong without it, or for a control that narrows
 * the whole page.
 */
export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <PageTitle title={title} back={back} className="min-w-min flex-1" />
      {children ? (
        // One action sits beside the title; several take a row of their own on a phone.
        <div className="ms-auto flex max-w-full min-w-0 flex-wrap items-center gap-2 max-sm:has-[>:nth-child(2)]:w-full max-sm:has-[>:nth-child(2)]:*:flex-1">{children}</div>
      ) : null}
      {description ? <div className={cn("text-ink-2 w-full min-w-0 text-[15px] leading-relaxed text-pretty", typeof description === "string" && "-mt-2")}>{typeof description === "string" ? <p className="max-w-[75ch]">{description}</p> : description}</div> : null}
    </header>
  );
}

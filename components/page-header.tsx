import * as React from "react";
import { createPortal } from "react-dom";

import { PageTitle, TitleSlotContext } from "@/components/page-title";
import { useMediaQuery } from "@/hooks/use-media-query";

/**
 * The head of every top-level page: its title, one line saying what the page is
 * for, and its main action at the end. On wide screens the title moves to the
 * top bar (`PageTitle`), and with no description the action goes with it, so
 * no row is left holding a lone button.
 */
export function PageHeader({
  title,
  description,
  back,
  children,
}: {
  title: string;
  /** One line under the title, or a control that narrows the page (the events stages). */
  description?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  const slot = React.useContext(TitleSlotContext);
  const wide = useMediaQuery("(min-width: 80rem)");
  const inBar = slot && wide && !description ? slot : null;
  return (
    <header className="flex flex-wrap has-[>:only-child]:lg:hidden items-center justify-between gap-x-4 gap-y-2 lg:gap-x-6">
      <PageTitle title={title} back={back} className="min-w-min flex-1" />
      {description ? (
        <div className="text-ink-2 max-w-[80ch] min-w-0 text-[15px] leading-relaxed text-pretty max-lg:order-1 max-lg:w-full lg:flex-1">
          {description}
        </div>
      ) : null}
      {inBar && children ? createPortal(<div className="ms-auto flex shrink-0 items-center gap-2 pe-3">{children}</div>, inBar) : null}
      {children && !inBar ? (
        // One action sits beside the title; several take a row of their own on a phone.
        <div className="ms-auto flex max-w-full min-w-0 flex-wrap items-center gap-2 max-sm:has-[>:nth-child(2)]:order-2 max-sm:has-[>:nth-child(2)]:w-full max-sm:has-[>:nth-child(2)]:*:flex-1">
          {children}
        </div>
      ) : null}
    </header>
  );
}

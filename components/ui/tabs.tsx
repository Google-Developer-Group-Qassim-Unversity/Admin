"use client";

import * as React from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Tabs as TabsPrimitive } from "radix-ui";

import { Count } from "@/components/gdg";
import { FOCUS_INSIDE } from "@/components/ui/styles";
import { useGlide } from "@/hooks/use-glide";
import { cn } from "@/lib/utils";

/**
 * Tabs: one system seen through different views. Words on a line, and an ink
 * underline that slides to the open one. Two forms with the same look:
 * `Tabs` + `TabsList` + `TabsTrigger` for views inside a page, and `LinkTabs`
 * for views that have an address of their own.
 */

function Row({ className, children, ref }: { className?: string; children: React.ReactNode; ref: React.Ref<HTMLDivElement> }) {
  return (
    // The line runs to the edges of a phone; the tabs scroll sideways over it instead of squashing.
    <div className={cn("border-line-strong/60 relative -mx-4 border-b px-2 sm:mx-0 sm:px-0 in-data-[slot=sheet-content]:mx-0 in-data-[slot=sheet-content]:px-0 in-data-[slot=dialog-content]:mx-0 in-data-[slot=dialog-content]:px-0", className)}>
      <div ref={ref} className="no-scrollbar group/tabs relative -mb-px flex gap-1 overflow-x-auto overscroll-x-contain">
        {children}
        <span
          aria-hidden="true"
          className="bg-foreground absolute bottom-0 left-0 hidden h-[3px] w-[calc(var(--glide-w)-16px)] translate-x-[calc(var(--glide-x)+8px)] rounded-t-full group-data-glide/tabs:block group-data-[glide=ready]/tabs:transition-[translate,width] group-data-[glide=ready]/tabs:duration-250 group-data-[glide=ready]/tabs:ease-out motion-reduce:transition-none!"
        />
      </div>
    </div>
  );
}

const TAB = cn(
  FOCUS_INSIDE,
  "text-ink-2 hover:text-foreground relative flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-md px-3 text-[15px] font-medium whitespace-nowrap transition-colors select-none",
  "data-[state=active]:text-foreground data-[state=active]:font-bold aria-[current=page]:text-foreground aria-[current=page]:font-bold",
  // A soft hint of the underline under the one you are about to open.
  "after:bg-line-strong after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-t-full after:opacity-0 after:transition-opacity hover:after:opacity-100 data-[state=active]:after:opacity-0 aria-[current=page]:after:opacity-0",
  "disabled:text-ink-3 disabled:pointer-events-none disabled:opacity-60",
);

interface TabFace {
  icon?: LucideIcon;
  count?: number;
  /** The count is work waiting on the reader. */
  mine?: boolean;
  children: React.ReactNode;
}

function Face({ icon: Icon, count, mine, children }: TabFace) {
  return (
    <>
      {Icon ? <Icon className="size-[18px] max-[400px]:hidden" strokeWidth={1.9} aria-hidden="true" /> : null}
      {children}
      {count ? <Count tone={mine ? "yellow" : undefined}>{count}</Count> : null}
    </>
  );
}

export function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-5", className)} {...props} />;
}

export function TabsList({ className, children, ...props }: Omit<React.ComponentProps<typeof TabsPrimitive.List>, "asChild">) {
  const ref = useGlide('[data-state="active"]');
  return (
    <TabsPrimitive.List data-slot="tabs-list" asChild {...props}>
      <div>
        <Row ref={ref} className={className}>
          {children}
        </Row>
      </div>
    </TabsPrimitive.List>
  );
}

export function TabsTrigger({ className, icon, count, mine, children, ...props }: Omit<React.ComponentProps<typeof TabsPrimitive.Trigger>, "children"> & TabFace) {
  return (
    <TabsPrimitive.Trigger data-slot="tabs-trigger" className={cn(TAB, className)} {...props}>
      <Face icon={icon} count={count} mine={mine}>
        {children}
      </Face>
    </TabsPrimitive.Trigger>
  );
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("min-w-0 flex-1 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring", className)} {...props} />;
}

/** The same tabs where each view is a page. */
export function LinkTabs({
  label,
  tabs,
  className,
}: {
  label: string;
  tabs: { href: string; label: React.ReactNode; active: boolean; icon?: LucideIcon; count?: number; mine?: boolean }[];
  className?: string;
}) {
  const ref = useGlide('[aria-current="page"]');
  return (
    <nav aria-label={label}>
      <Row ref={ref} className={className}>
        {tabs.map((tab) => (
          <Link key={tab.href} href={tab.href} aria-current={tab.active ? "page" : undefined} className={TAB}>
            <Face icon={tab.icon} count={tab.count} mine={tab.mine}>
              {tab.label}
            </Face>
          </Link>
        ))}
      </Row>
    </nav>
  );
}

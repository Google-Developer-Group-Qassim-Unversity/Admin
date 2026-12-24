import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/** The card a list of rows sits in. Its rows can lay themselves out by its width (`@lg:`), not the screen's. */
export function ListCard({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("bg-card border-line [background-image:var(--card-light)] @container overflow-hidden rounded-xl border shadow-[var(--e1)]", className)} {...props} />;
}

/** A row that opens something: the same height, line and hover everywhere. */
export const LIST_ROW =
  "border-line group hover:bg-surface-2 active:bg-surface-2 focus-visible:outline-ring flex min-h-16 items-center gap-3 border-b px-4 py-2.5 outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2";

/** The one line a list shows when it has nothing. */
export function ListEmpty({ children }: { children: React.ReactNode }) {
  return <div className="text-ink-2 px-4 py-5 text-[14px] text-pretty">{children}</div>;
}

export function RowChevron() {
  return <ChevronRight className="text-ink-3 group-hover:text-foreground size-[18px] shrink-0 transition-colors rtl:-scale-x-100" aria-hidden="true" />;
}

/** The quiet link at the end of a section's heading. */
export function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="text-ink-2 hover:text-foreground focus-visible:outline-ring inline-flex min-h-8 items-center gap-0.5 rounded-md text-[14px] outline-none focus-visible:outline-2 pointer-coarse:min-h-11"
    >
      {children}
      <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
    </Link>
  );
}

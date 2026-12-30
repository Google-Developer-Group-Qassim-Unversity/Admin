import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { FOCUS, FOCUS_INSIDE } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

/** A row that opens something: the same height, line and hover everywhere. */
export const LIST_ROW = cn(
  FOCUS_INSIDE,
  "border-line group hover:bg-surface-2 active:bg-surface-2 flex min-h-16 cursor-pointer items-center gap-3 border-b px-4 py-2.5 transition-colors sm:px-5",
);

/**
 * The name of a row that opens it from anywhere, for a row with links or
 * buttons of its own, which take `relative z-1` to stay on top. The row is
 * `relative` and lights up with `has-[[data-open]:hover]:bg-surface-2`.
 */
export const OPENS_ROW =
  "cursor-pointer text-start text-[15px] leading-snug font-bold underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:rounded-lg focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-ring";

export function RowChevron() {
  return <ChevronRight className="text-ink-3 group-hover:text-foreground size-[18px] shrink-0 transition-[color,translate] duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />;
}

/** The quiet link at the end of a section's heading. */
export function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(FOCUS, "text-ink-2 hover:text-foreground inline-flex min-h-8 items-center gap-0.5 rounded-sm text-[14px] underline-offset-4 transition-colors hover:underline pointer-coarse:min-h-11")}
    >
      {children}
      <ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
    </Link>
  );
}

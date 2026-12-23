import * as React from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The shared pieces of the GDG look (DESIGN.md). The names are left from the
 * previous design; what they draw is the new one. Every piece takes a `tone`,
 * and a tone is always a state:
 *
 *   green  done, open, published         ochre  waiting on someone (often you)
 *   madder returned, overdue, failed     indigo with a team, upcoming, informational
 *   umber  draft, inactive
 */
export type DoorTone = "green" | "ochre" | "madder" | "indigo" | "umber";

/**
 * `neutral` has no state (a page icon, a member, a setting). Use it whenever
 * the honest answer to "which state is this?" is "none".
 */
export type Tone = DoorTone | "neutral";

/** A solid fill and the text that sits on it. Small marks only. */
export const PLATE: Record<Tone, string> = {
  neutral: "bg-surface-2 text-ink-2",
  green: "bg-door-green text-on-door",
  ochre: "bg-door-ochre text-on-door-ochre",
  madder: "bg-door-madder text-on-door",
  indigo: "bg-door-indigo text-on-door",
  umber: "bg-door-umber text-on-door",
};

/** A tinted ground with its readable ink: chips, pills, highlighted rows. */
export const SOFT: Record<Tone, string> = {
  neutral: "bg-sunk text-ink-2",
  green: "bg-door-green-soft text-door-green-ink",
  ochre: "bg-door-ochre-soft text-door-ochre-ink",
  madder: "bg-door-madder-soft text-door-madder-ink",
  indigo: "bg-door-indigo-soft text-door-indigo-ink",
  umber: "bg-door-umber-soft text-door-umber-ink",
};

/** Just the ink, for text on the page or a card. */
export const INK: Record<Tone, string> = {
  neutral: "text-ink-2",
  green: "text-door-green-ink",
  ochre: "text-door-ochre-ink",
  madder: "text-door-madder-ink",
  indigo: "text-door-indigo-ink",
  umber: "text-door-umber-ink",
};

/** Just the solid colour, for marks and fills. */
export const FILL: Record<Tone, string> = {
  neutral: "bg-adobe",
  green: "bg-door-green",
  ochre: "bg-door-ochre",
  madder: "bg-door-madder",
  indigo: "bg-door-indigo",
  umber: "bg-door-umber",
};

const PLATE_SIZE = {
  sm: "size-9 rounded-[12px] [&_svg]:size-4",
  md: "size-10 rounded-[14px] [&_svg]:size-[18px]",
  lg: "size-14 rounded-[16px] [&_svg]:size-6",
} as const;

/** An icon on a soft tile in its state's colour. Decorative: the row it sits in carries the words. */
export function Plate({
  tone,
  icon: Icon,
  size = "md",
  className,
  children,
}: {
  tone: Tone;
  icon?: LucideIcon;
  size?: keyof typeof PLATE_SIZE;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <span aria-hidden="true" className={cn("grid shrink-0 place-items-center", SOFT[tone], PLATE_SIZE[size], className)}>
      {Icon ? <Icon strokeWidth={2} /> : children}
    </span>
  );
}

/** A small state dot. */
export function Mark({ tone, className }: { tone: Tone; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-2 shrink-0 rounded-full", FILL[tone], className)} />;
}

/** Google's ribbon, in a strip of its own so it never runs behind text. */
export function RibbonBand() {
  const id = React.useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 40"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      className="pointer-events-none block h-9 w-full ltr:-scale-x-100"
    >
      <defs>
        <linearGradient id={id} x1="640" x2="0" y1="0" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--r1)" />
          <stop offset=".3" stopColor="var(--r2)" />
          <stop offset=".52" stopColor="var(--r3)" />
          <stop offset=".7" stopColor="var(--r4)" />
          <stop offset=".86" stopColor="var(--r5)" />
          <stop offset="1" stopColor="var(--r6)" />
        </linearGradient>
      </defs>
      <path d="M660 -14 C 580 34, 500 36, 410 20 S 250 2, 170 20 S 40 38, -20 6" stroke={`url(#${id})`} strokeWidth="11" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The one feature card a screen may have. For something waiting on the reader
 * (`ochre`, `madder`) it's the dark card with the ribbon across its top;
 * everything inside it uses the dark palette, in both themes. A state that asks
 * for nothing (`green`, `indigo`, `umber`) is an ordinary card.
 */
export function Door({
  tone = "ochre",
  className,
  innerClassName,
  children,
  ...props
}: React.ComponentProps<"section"> & { tone?: DoorTone; innerClassName?: string }) {
  if (tone !== "ochre" && tone !== "madder") {
    return (
      <section className={cn("bg-card border-line overflow-hidden rounded-xl border", className)} {...props}>
        <div className={cn("flex flex-col gap-3 p-4 sm:p-5", innerClassName)}>{children}</div>
      </section>
    );
  }
  return (
    <section className={cn("overflow-hidden rounded-4xl bg-[var(--feature)]", className)} {...props}>
      <div className="dark text-foreground">
        <RibbonBand />
        <div className={cn("flex flex-col gap-3 px-5 pt-2 pb-5 sm:px-6 sm:pb-6", innerClassName)}>{children}</div>
      </div>
    </section>
  );
}

/** A quieter area inside a feature card, where the details sit. */
export function DoorPanel({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("bg-surface-2 flex flex-col gap-1 rounded-2xl px-4 py-3.5", className)} {...props} />;
}

/**
 * How far a request has come: a green dot for each finished step, a longer bar
 * for the one it is on now, grey for what is left.
 */
export function Tarma({
  current,
  total = 5,
  tone = "ochre",
  returned = false,
  done = false,
  label,
  className,
}: {
  /** Zero-based index of the step the thing is on. */
  current: number;
  total?: number;
  /** The colour of the current step: whose turn it is. */
  tone?: DoorTone;
  /** The current step was sent back. */
  returned?: boolean;
  /** Every step is done. */
  done?: boolean;
  /** Words for screen readers, e.g. "Step 2 of 5: With Design & Logistics". */
  label?: string;
  className?: string;
}) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("inline-flex shrink-0 items-center gap-[5px]", className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          style={{ "--i": i } as React.CSSProperties}
          className={cn(
            "animate-tarma h-2 rounded-full",
            done || i < current
              ? "w-2 bg-[var(--green-brand)]"
              : i === current
                ? cn("w-6", FILL[returned ? "madder" : tone])
                : "bg-line-strong w-2",
          )}
        />
      ))}
    </span>
  );
}

/** A bar in equal parts: how much of something is filled in. */
export function Courses({ done, total, className, label }: { done: number; total: number; className?: string; label?: string }) {
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("flex gap-1", className)}
    >
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          className={cn(
            "h-2 flex-1 rounded-full",
            i < done ? "bg-[var(--green-brand)]" : "bg-surface-3",
          )}
        />
      ))}
    </span>
  );
}

/** A counter: grey by default, the yellow pill when it is waiting on the reader. */
export function Count({
  children,
  tone,
  className,
}: {
  children: React.ReactNode;
  tone?: "ochre" | "madder";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "tabular inline-grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-[12px] leading-none font-bold",
        tone === "ochre" ? "text-pill-ink [background:var(--pill)]" : tone ? SOFT[tone] : "bg-surface-3 text-ink-2",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * A section heading. `action` sits on the trailing side (a link, a button, a filter).
 */
export function SectionHead({
  title,
  count,
  countTone,
  action,
  as: Tag = "h2",
  id,
  className,
}: {
  title: React.ReactNode;
  count?: React.ReactNode;
  countTone?: "ochre" | "madder";
  action?: React.ReactNode;
  as?: "h2" | "h3";
  id?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2 pb-2", className)}>
      <Tag id={id} className="inline-flex items-center gap-2.5 text-[17px] leading-snug font-extrabold">
        {title}
        {count != null ? <Count tone={countTone}>{count}</Count> : null}
      </Tag>
      {action ? <div className="flex min-w-0 flex-wrap items-center gap-2 text-[13.5px] font-bold">{action}</div> : null}
    </div>
  );
}

/** Cells that belong together: one card split by thin lines. Children need their own `bg-card`. */
export function Mortar({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("bg-line border-line grid gap-px overflow-hidden rounded-xl border", className)} {...props} />;
}

/** One labelled fact: muted term, value. Use inside a `<dl className="grid grid-cols-[max-content_1fr]">`. */
export function Fact({ term, children, className }: { term: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <>
      <dt className={cn("text-ink-2 border-rule border-b py-2 pe-4 text-sm", className)}>{term}</dt>
      <dd className={cn("border-rule border-b py-2 text-sm font-medium", className)}>{children}</dd>
    </>
  );
}

/**
 * Loading placeholder for a list of rows: the same height and rhythm as the
 * real rows (plate, title, meta line), so nothing jumps when data arrives.
 */
export function RowsSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("flex flex-col", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="border-rule flex min-h-16 items-center gap-3 border-b px-1 py-3">
          <span className="bg-sunk size-10 shrink-0 animate-pulse rounded-[14px] motion-reduce:animate-none" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="bg-sunk h-3.5 w-1/2 animate-pulse rounded-sm motion-reduce:animate-none" />
            <span className="bg-sunk h-3 w-2/3 animate-pulse rounded-sm motion-reduce:animate-none" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** An empty list: one quiet line saying what would be here, and the action that fills it. */
export function EmptyLine({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border-rule flex min-h-16 flex-wrap items-center justify-between gap-3 border-b px-1 py-4", className)}>
      <p className="text-ink-2 text-sm">{children}</p>
      {action}
    </div>
  );
}

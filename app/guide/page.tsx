"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Award, CalendarPlus, ChevronDown, Megaphone, Palette, ScanLine, Users, type LucideIcon } from "lucide-react";

import type { FloodTone } from "@/components/flood-card";
import { SectionHead } from "@/components/gdg";
import { PageHeader } from "@/components/page-header";
import { useProjectsEnabled } from "@/hooks/use-project-gallery";
import { useReader } from "@/hooks/use-journeys";
import type { PipelineRules } from "@/lib/pipeline-types";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

const STEPS: { key: string; icon: LucideIcon; color: FloodTone }[] = [
  { key: "book", icon: CalendarPlus, color: "blue" },
  { key: "prepare", icon: Palette, color: "red" },
  { key: "publish", icon: Megaphone, color: "yellow" },
  { key: "accept", icon: Users, color: "green" },
  { key: "attend", icon: ScanLine, color: "blue" },
  { key: "wrap", icon: Award, color: "red" },
];

const QUESTIONS = ["tomorrow", "late", "hold", "closed", "returned", "change", "access", "points", "projects", "direct"] as const;

/** Until the club's own numbers arrive, or for someone who can't open the booking page. */
const USUAL: Pick<PipelineRules, "lockout_days" | "max_booking_days" | "hold_hours" | "fix_hours"> = { lockout_days: 4, max_booking_days: 4, hold_hours: 24, fix_hours: 12 };

/**
 * How the club runs an event, on one page: six steps down the ribbon, then
 * short answers. A feature that changes how something is done changes its line
 * here in the same PR.
 */
export default function GuidePage() {
  const t = useTranslations("guide");
  const { me } = useReader();
  const projects = useProjectsEnabled();
  const { lockout_days: lockout, max_booking_days: max, hold_hours: hold, fix_hours: fix } = me.data?.rules ?? USUAL;
  const numbers = { lockout, max, hold, fix };

  return (
    <div className="flex w-full max-w-[960px] flex-col gap-8">
      <PageHeader title={t("title")} />
      <p className="text-ink-2 -mt-4 max-w-[62ch] text-[17px] leading-relaxed text-pretty">{t("intro")}</p>

      <ol className="flex flex-col">
        {STEPS.map(({ key, icon: Icon, color }, i) => (
          <li key={key} className="relative flex gap-5 pb-9 last:pb-0">
            {i < STEPS.length - 1 ? (
              // The ribbon running down to the next step, swaying as it goes. It draws itself step by step.
              <svg aria-hidden="true" viewBox="0 0 60 100" preserveAspectRatio="none" className="pointer-events-none absolute start-0 top-7 h-full w-[60px]">
                <path
                  pathLength={1}
                  className="animate-ribbon"
                  style={{ "--delay": `${i * 220}ms`, animationDuration: "420ms" } as React.CSSProperties}
                  d={i % 2 ? "M30 0C8 34 8 66 30 100" : "M30 0C52 34 52 66 30 100"}
                  stroke={`var(--st-${color})`}
                  strokeWidth="10"
                  fill="none"
                />
              </svg>
            ) : null}
            <span className="bg-card relative grid size-[60px] shrink-0 place-items-center rounded-full border-4 shadow-[var(--e1)]" style={{ borderColor: `var(--st-${color})` }}>
              <Icon className="size-6" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <h2 className="text-[21px] leading-snug font-black">{t(`steps.${key}.title`)}</h2>
              <p className="text-ink-2 mt-0.5 max-w-[60ch] text-[16px] leading-relaxed text-pretty">{t(`steps.${key}.body`, numbers)}</p>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="guide-questions">
        <SectionHead id="guide-questions" title={t("questions.title")} />
        <Card as="div" flush>
          {QUESTIONS.filter((key) => projects || key !== "projects").map((key) => (
            <details key={key} className="group border-line border-b last:border-b-0">
              <summary className="hover:bg-surface-2 focus-visible:outline-ring flex min-h-14 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 list-none items-center gap-3 px-4 py-3 text-[16px] font-extrabold sm:px-5 [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{t(`questions.${key}.q`)}</span>
                <ChevronDown className={cn("text-ink-3 size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none")} aria-hidden="true" />
              </summary>
              <p className="text-ink-2 max-w-[68ch] px-4 pb-4 text-[16px] leading-relaxed text-pretty sm:px-5">{t(`questions.${key}.a`, numbers)}</p>
            </details>
          ))}
        </Card>
      </section>
    </div>
  );
}

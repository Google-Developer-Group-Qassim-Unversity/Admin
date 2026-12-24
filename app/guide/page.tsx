"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Award, CalendarPlus, ChevronDown, Megaphone, Palette, ScanLine, Users, type LucideIcon } from "lucide-react";

import { FloodCard, type FloodTone } from "@/components/flood-card";
import { SectionHead } from "@/components/gdg";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { useAccess } from "@/hooks/use-access";
import { useReader } from "@/hooks/use-journeys";
import type { PipelineRules } from "@/lib/pipeline-types";
import { cn } from "@/lib/utils";

const STEPS: { key: string; icon: LucideIcon; color: FloodTone }[] = [
  { key: "book", icon: CalendarPlus, color: "blue" },
  { key: "prepare", icon: Palette, color: "red" },
  { key: "publish", icon: Megaphone, color: "yellow" },
  { key: "accept", icon: Users, color: "green" },
  { key: "attend", icon: ScanLine, color: "blue" },
  { key: "wrap", icon: Award, color: "red" },
];

const QUESTIONS = ["tomorrow", "late", "hold", "closed", "returned", "change", "access", "points", "direct"] as const;

/** Until the club's own numbers arrive, or for someone who can't open the booking page. */
const USUAL: Pick<PipelineRules, "lockout_days" | "max_booking_days" | "hold_hours" | "fix_hours"> = { lockout_days: 4, max_booking_days: 4, hold_hours: 24, fix_hours: 12 };

/**
 * How the club runs an event, on one page: six steps down a line, then
 * short answers. A feature that changes how something is done changes its line
 * here in the same PR.
 */
export default function GuidePage() {
  const t = useTranslations("guide");
  const { me } = useReader();
  const { can } = useAccess();
  const { lockout_days: lockout, max_booking_days: max, hold_hours: hold, fix_hours: fix } = me.data?.rules ?? USUAL;
  const numbers = { lockout, max, hold, fix };

  return (
    <div className="flex w-full max-w-[860px] flex-col gap-8">
      <PageHeader title={t("title")}>
        {can("pipeline.request") ? (
          <Button asChild className="max-lg:hidden">
            <Link href="/pipeline?book=1">
              <CalendarPlus />
              {t("book")}
            </Link>
          </Button>
        ) : null}
      </PageHeader>
      <p className="text-ink-2 -mt-4 max-w-[62ch] text-[17px] leading-relaxed text-pretty">{t("intro")}</p>

      <ol className="flex flex-col">
        {STEPS.map(({ key, icon: Icon, color }, i) => (
          <li key={key} className="relative flex gap-5 pb-9 last:pb-0">
            {i < STEPS.length - 1 ? <span aria-hidden="true" className="bg-track absolute start-[25px] top-[64px] bottom-2 w-1.5 rounded-full" /> : null}
            <FloodCard as="div" tone={color} aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl">
              <Icon className="size-6" strokeWidth={2.1} />
            </FloodCard>
            <div className="min-w-0 flex-1 pt-1">
              <h2 className="text-[21px] leading-snug font-black">{t(`steps.${key}.title`)}</h2>
              <p className="text-ink-2 mt-0.5 max-w-[60ch] text-[16px] leading-relaxed text-pretty">{t(`steps.${key}.body`, numbers)}</p>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="guide-questions">
        <SectionHead id="guide-questions" title={t("questions.title")} />
        <div className="bg-card border-line overflow-hidden rounded-xl border">
          {QUESTIONS.map((key) => (
            <details key={key} className="group border-line border-b last:border-b-0">
              <summary className="hover:bg-surface-2 flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 text-[16px] font-extrabold sm:px-5 [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{t(`questions.${key}.q`)}</span>
                <ChevronDown className={cn("text-ink-3 size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none")} aria-hidden="true" />
              </summary>
              <p className="text-ink-2 max-w-[68ch] px-4 pb-4 text-[16px] leading-relaxed text-pretty sm:px-5">{t(`questions.${key}.a`, numbers)}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

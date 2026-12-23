"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { RelativeDay } from "@/components/events-table";
import { Door } from "@/components/najdi";
import { Button } from "@/components/ui/button";
import type { Event } from "@/lib/api-types";
import { nextStepFor } from "@/lib/event-next-step";
import { parseLocalDateTime } from "@/lib/utils";

/** The one step the event is waiting for, at the head of its page. Nothing when it waits for nothing. */
export function NextStepCard({ event, className }: { event: Event; className?: string }) {
  const t = useTranslations("events");
  const [now] = React.useState(() => Date.now());
  const step = nextStepFor(event, new Date(now));
  const start = parseLocalDateTime(event.start_datetime);
  if (step.key === "done" || step.key === "cancelled") return null;

  return (
    <Door tone="ochre" className={className} aria-labelledby="next-step">
      <div className="flex flex-col gap-0.5">
        <h2 id="next-step" className="text-xl leading-snug font-extrabold">
          {t(`nextCard.${step.key}`)}
        </h2>
        {start.getTime() > now ? (
          <p className="text-ink-2 text-[14px]">
            {t("nextCard.starts")} <RelativeDay date={start} now={now} />
          </p>
        ) : null}
      </div>
      <Button asChild className="self-start">
        <Link href={step.href}>{t(`nextStep.${step.key}`)}</Link>
      </Button>
    </Door>
  );
}

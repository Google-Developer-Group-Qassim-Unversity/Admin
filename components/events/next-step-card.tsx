"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { STOP_ICON } from "@/components/event-ribbon";
import { FeatureCard } from "@/components/feature-card";
import { useJourneyWords } from "@/components/journey";
import { Button } from "@/components/ui/button";
import { useOwedCertificatesOf, useReader } from "@/hooks/use-journeys";
import type { Event } from "@/lib/api-types";
import { STOPS, journeyOfEvent } from "@/lib/journey";

/** What the event waits on the reader for, when that happens on another of its pages. Nothing otherwise. */
export function NextStepCard({ event }: { event: Event }) {
  const [now] = React.useState(() => Date.now());
  const pathname = usePathname();
  const words = useJourneyWords();
  const { reader } = useReader();
  const owed = useOwedCertificatesOf(event, now);
  const journey = journeyOfEvent(event, reader, now, owed);
  if (!journey?.action || journey.action.href === pathname.replace(/\/$/, "") || journey.say.key === "registrationNotOpen") return null;
  const Icon = STOP_ICON[STOPS[Math.min(journey.at, STOPS.length - 1)]];

  return (
    <FeatureCard
      tone={journey.tone}
      aria-labelledby="next-step"
      lead={
        <span className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-full" aria-hidden="true">
          <Icon className="size-6" strokeWidth={2.2} />
        </span>
      }
      actions={
        <Button asChild size="xl">
          <Link href={journey.action.href}>
            {words.action(journey)}
            <ArrowLeft className="ltr:-scale-x-100" />
          </Link>
        </Button>
      }
    >
      <h2 id="next-step" className="flex min-h-12 items-center text-[21px] leading-snug font-black">
        {words.say(journey)}
      </h2>
    </FeatureCard>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { EventAction } from "@/components/event-action";
import { useJourneyWords } from "@/components/journey";
import { Button } from "@/components/ui/button";
import { useOwedCertificatesOf, useReader } from "@/hooks/use-journeys";
import type { Event } from "@/lib/api-types";
import { journeyOfEvent } from "@/lib/journey";

/** What the event waits on the reader for, when that happens on another of its pages. Nothing otherwise. */
export function NextStepCard({ event }: { event: Event }) {
  const [now] = React.useState(() => Date.now());
  const pathname = usePathname();
  const words = useJourneyWords();
  const { reader } = useReader();
  const owed = useOwedCertificatesOf(event, now);
  const journey = journeyOfEvent(event, reader, now, owed);
  if (!journey?.action || journey.action.href === pathname.replace(/\/$/, "") || journey.say.key === "registrationNotOpen") return null;

  return (
    <EventAction
      id="next-step"
      tone={journey.tone}
      title={words.say(journey)}
      actions={
        <Button asChild size="xl">
          <Link href={journey.action.href}>
            {words.action(journey)}
            <ArrowLeft className="ltr:-scale-x-100" />
          </Link>
        </Button>
      }
    />
  );
}

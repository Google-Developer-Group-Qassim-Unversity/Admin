"use client";

import * as React from "react";
import { CalendarDays, Clock, ExternalLink, Globe, MapPin, QrCode, Users, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Poster } from "@/components/event-bits";
import { CopyLink } from "@/components/copy-link";
import { EventQrCodeDialog } from "@/components/event-qr-code-dialog";
import { EventLine, type LineStep } from "@/components/event-line";
import { SayDot, useJourneyWords } from "@/components/journey";
import { PageBack } from "@/components/page-title";
import { IconButton } from "@/components/ui/icon-button";
import { usePosterHue } from "@/hooks/use-poster-hue";
import { config } from "@/lib/config";
import { Card } from "@/components/ui/card";
import type { Journey, Step } from "@/lib/journey";

function HeadFact({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <li className="border-line-strong flex min-w-0 items-start gap-2 border-s px-3 leading-5 sm:px-4 sm:leading-6">
      <Icon className="mt-px size-[18px] shrink-0 max-sm:hidden sm:mt-[3px]" strokeWidth={2} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/**
 * The top of an event, the same from the day it is booked to the day it is
 * closed: its poster, its name, when and where, its link, the line that says
 * which steps are behind it and whose turn it is, and what it waits for. The
 * light on it is a little of the poster's own colour.
 */
export function EventHeader({
  journey: j,
  back,
  looking,
  steps,
  lineRef,
  place,
  online = false,
  link,
  status,
  actions,
  actionRef,
}: {
  journey: Journey;
  back: { href: string; label: string };
  looking?: Step;
  steps: Partial<Record<Step, LineStep>>;
  lineRef?: React.Ref<HTMLElement>;
  place?: string | null;
  online?: boolean;
  /** The event's page on the website; `open` once members can see it. */
  link?: { id: number; open: boolean } | null;
  /** Said in place of whose turn it is (a cancelled event). */
  status?: React.ReactNode;
  actions?: React.ReactNode;
  /** Where the page puts what the event waits for (`EventAction`). */
  actionRef?: React.Ref<HTMLDivElement>;
}) {
  const t = useTranslations("eventLayout");
  const tj = useTranslations("journey");
  const words = useJourneyWords();
  const wait = words.wait(j);
  const hue = usePosterHue(j.image);
  const frame = "w-[68px] rounded-xl sm:w-[156px] sm:rounded-2xl";
  const poster = <Poster src={j.image} seed={j.departmentId} sizes="160px" labelClassName="max-sm:sr-only" label={j.image ? undefined : tj("noPoster")} className={frame} />;

  return (
    <div className="flex flex-col gap-1.5">
      <PageBack {...back} />
      <Card
        as="header"
        lit
        flush
        data-lit=""
        className="event-sky group/head relative"
        style={hue == null ? undefined : ({ "--tint": `oklch(0.7 0.15 ${hue})` } as React.CSSProperties)}
      >
        <div className="flex items-start gap-3.5 px-4 pt-4 max-sm:pt-3.5 sm:gap-7 sm:px-7 sm:pt-7">
          {j.image ? (
            <a
              href={j.image}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("openPoster")}
              className="focus-visible:outline-ring shrink-0 rounded-2xl transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {poster}
            </a>
          ) : (
            poster
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:gap-3">
            <div className="flex items-start justify-between gap-3">
              <h1 className="min-w-0 text-[21px] leading-[1.3] font-bold text-balance sm:text-[40px] sm:leading-[1.2]">
                <bdi>{words.title(j)}</bdi>
              </h1>
              {actions ? <div className="hidden shrink-0 items-center gap-2 lg:flex">{actions}</div> : null}
            </div>
            {/* When the page puts an action under the line, that already says it. */}
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] font-semibold group-has-data-event-action/head:hidden sm:text-[18px]">
              {status ?? (
                <>
                  <span className="flex min-w-0 items-center gap-2.5">
                    <SayDot tone={j.tone} />
                    <span className="min-w-0">{words.say(j)}</span>
                  </span>
                  {wait ? <span className="text-ink-2 font-normal">{wait}</span> : null}
                </>
              )}
            </p>
            {/* Each fact starts with a thin bar; the one that opens a row is clipped away. */}
            <div className="overflow-hidden">
              <ul className="tabular -ms-3 flex flex-wrap gap-y-1.5 text-[14px] font-medium sm:-ms-4 sm:text-[16px]">
                <HeadFact icon={CalendarDays}>{words.dates(j.dates, { weekdays: true })}</HeadFact>
                {j.time ? <HeadFact icon={Clock}>{words.time(j.time)}</HeadFact> : null}
                {place ? (
                  <HeadFact icon={online ? Globe : MapPin}>
                    <bdi>{place}</bdi>
                  </HeadFact>
                ) : null}
                <HeadFact icon={Users}>
                  <bdi>{words.department(j)}</bdi>
                </HeadFact>
              </ul>
            </div>
            {link ? <EventLink id={link.id} open={link.open} name={words.title(j)} className="mt-1 max-sm:hidden" /> : null}
          </div>
        </div>
        {link || actions ? (
          <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-7 sm:pt-4 lg:hidden">
            {link ? <EventLink id={link.id} open={link.open} name={words.title(j)} className="sm:hidden" /> : null}
            {actions}
          </div>
        ) : null}
        <EventLine ref={lineRef} line={j.line} tone={j.tone} looking={looking} steps={steps} className="mt-1" />
        <div ref={actionRef} />
      </Card>
    </div>
  );
}

/** The event's address on the website: copy it, show its QR, or open it. */
function EventLink({ id, open, name, className }: { id: number; open: boolean; name: string; className?: string }) {
  const tp = useTranslations("publishItem");
  const url = `${config.memberAppUrl}/events/${id}`;
  return (
    <CopyLink url={url} label={tp("eventLink")} copyLabel={tp("copyLink")} short className={className}>
      <EventQrCodeDialog
        url={url}
        eventName={name}
        trigger={
          <IconButton label={tp("showQr")} size="sm">
            <QrCode />
          </IconButton>
        }
      />
      {open ? (
        <IconButton label={tp("openEvent")} size="sm" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
          </a>
        </IconButton>
      ) : null}
    </CopyLink>
  );
}

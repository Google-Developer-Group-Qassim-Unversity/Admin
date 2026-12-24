"use client";

import * as React from "react";
import { CalendarDays, Clock, Copy, ExternalLink, Globe, MapPin, QrCode, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { Poster } from "@/components/event-bits";
import { EventQrCodeDialog } from "@/components/event-qr-code-dialog";
import { EventRibbon, type RibbonStop } from "@/components/event-ribbon";
import { SayDot, useJourneyWords } from "@/components/journey";
import { PageBack } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { config } from "@/lib/config";
import type { Journey, Stop } from "@/lib/journey";

function HeadFact({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      <Icon className="text-ink-3 mt-[3px] size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/**
 * The top of an event, the same from the day it is booked to the day it is
 * closed: its poster, its name, when and where, its link, and the ribbon that
 * says how far it has come and leads to each of its pages. The light behind
 * the ribbon comes from the stop the event is at.
 */
export function EventHeader({
  journey: j,
  back,
  looking,
  stops,
  place,
  online = false,
  link,
  status,
  actions,
}: {
  journey: Journey;
  back: { href: string; label: string };
  looking?: Stop;
  stops: RibbonStop[];
  place?: string | null;
  online?: boolean;
  /** The event's page on the website; `open` once members can see it. */
  link?: { id: number; open: boolean } | null;
  /** Said in place of whose turn it is (a cancelled event). */
  status?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const t = useTranslations("eventLayout");
  const tj = useTranslations("journey");
  const words = useJourneyWords();
  const wait = words.wait(j);
  const poster = <Poster src={j.image} seed={j.departmentId} sizes="150px" label={j.image ? undefined : tj("noPoster")} className="w-full rounded-[18px]" />;

  return (
    <header
      className="event-sky border-line relative rounded-4xl border shadow-[var(--e2)]"
      data-tone={j.tone}
    >
      <PageBack {...back} />
      <div className="flex items-start gap-4 px-4 pt-5 sm:gap-6 sm:px-7 sm:pt-7">
        <div className="relative w-[92px] shrink-0 sm:w-[132px]">
          {j.image ? (
            // The poster's own colours, spilling onto the card behind it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={j.image} alt="" aria-hidden="true" className="absolute inset-x-0 top-4 -z-0 h-full w-full scale-95 rounded-[18px] object-cover opacity-60 blur-xl" />
          ) : null}
          {j.image ? (
            <a
              href={j.image}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("openPoster")}
              className="focus-visible:outline-ring relative block rounded-[18px] transition-transform duration-200 outline-none hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {poster}
            </a>
          ) : (
            poster
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3">
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 text-[23px] leading-[1.25] font-black text-balance sm:text-[34px]">
              <bdi>{words.title(j)}</bdi>
            </h1>
            {actions ? <div className="hidden shrink-0 items-center gap-2 lg:flex">{actions}</div> : null}
          </div>
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] font-bold sm:text-[16px]">
            {status ?? (
              <>
                <SayDot tone={j.tone} />
                <span>{words.say(j)}</span>
                {wait ? <span className="text-ink-2 font-medium">{wait}</span> : null}
              </>
            )}
          </p>
          <div className="text-ink-2 tabular flex flex-wrap gap-x-4 gap-y-1 text-[14px] font-medium sm:gap-x-5 sm:text-[15px]">
            <HeadFact icon={CalendarDays}>{words.dates(j.dates)}</HeadFact>
            {j.time ? <HeadFact icon={Clock}>{words.time(j.time)}</HeadFact> : null}
            {place ? (
              <HeadFact icon={online ? Globe : MapPin}>
                <bdi>{place}</bdi>
              </HeadFact>
            ) : null}
            <HeadFact icon={Users}>
              <bdi>{words.department(j)}</bdi>
            </HeadFact>
          </div>
          {link ? <EventLink id={link.id} open={link.open} name={words.title(j)} className="max-sm:hidden" /> : null}
        </div>
      </div>
      {link || actions ? (
        <div className="flex flex-wrap items-center gap-2 px-4 pt-3.5 sm:px-7 lg:hidden">
          {link ? <EventLink id={link.id} open={link.open} name={words.title(j)} className="min-w-0 flex-1 basis-60 sm:hidden" /> : null}
          {actions}
        </div>
      ) : null}
      <EventRibbon at={j.at} tone={j.tone} looking={looking} stops={stops} className="mt-1" />
    </header>
  );
}

/** The event's address on the website: copy it, show its QR, or open it. */
function EventLink({ id, open, name, className }: { id: number; open: boolean; name: string; className?: string }) {
  const tp = useTranslations("publishItem");
  const url = `${config.memberAppUrl}/events/${id}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(tp("linkCopied"));
    } catch {
      toast.error(tp("copyFailed"));
    }
  };
  return (
    <div className={className}>
      <div role="group" aria-label={tp("eventLink")} className="bg-card border-line flex w-full items-center gap-0.5 rounded-full border p-1 shadow-[var(--e1)] sm:w-fit sm:max-w-full">
        <span dir="ltr" className="tabular min-w-0 flex-1 truncate ps-3 pe-2 text-[14px] font-medium">
          {url.replace(/^https?:\/\//, "")}
        </span>
        <Button variant="ghost" size="icon-sm" className="rounded-full pointer-coarse:size-11" onClick={copy} title={tp("copyLink")} aria-label={tp("copyLink")}>
          <Copy />
        </Button>
        <EventQrCodeDialog
          url={url}
          eventName={name}
          trigger={
            <Button variant="ghost" size="icon-sm" className="rounded-full pointer-coarse:size-11" title={tp("showQr")} aria-label={tp("showQr")}>
              <QrCode />
            </Button>
          }
        />
        {open ? (
          <Button variant="ghost" size="icon-sm" className="rounded-full pointer-coarse:size-11" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer" title={tp("openEvent")} aria-label={tp("openEvent")}>
              <ExternalLink />
            </a>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

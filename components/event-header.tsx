"use client";

import * as React from "react";
import { CalendarDays, Clock, Copy, ExternalLink, Globe, MapPin, QrCode, Users, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

import { Poster } from "@/components/event-bits";
import { EventQrCodeDialog } from "@/components/event-qr-code-dialog";
import { EventLine, type LineStep } from "@/components/event-line";
import { useJourneyWords } from "@/components/journey";
import { PageBack } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { config } from "@/lib/config";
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
 * which steps are behind it and whose turn it is, and what it waits for. All
 * of it is one block in the colour of whose turn it is.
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
  const frame = "w-[68px] rounded-xl sm:w-[156px] sm:rounded-2xl";
  const poster = <Poster src={j.image} seed={j.departmentId} sizes="160px" label={j.image ? undefined : tj("noPoster")} className={frame} />;

  return (
    <header className="flood group/head relative overflow-hidden rounded-4xl" data-tone={j.tone}>
      <PageBack {...back} />
      <div className="flex items-start gap-3.5 px-4 pt-4 max-sm:pt-3.5 sm:gap-7 sm:px-7 sm:pt-7">
        {j.image ? (
          <a
            href={j.image}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("openPoster")}
            className="focus-visible:outline-ring shrink-0 rounded-2xl outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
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
                <span>{words.say(j)}</span>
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
      <EventLine ref={lineRef} line={j.line} looking={looking} steps={steps} className="p-2.5 sm:p-4 sm:pt-6" />
      <div ref={actionRef} />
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
      <div role="group" aria-label={tp("eventLink")} className="bg-card flex w-fit items-center gap-0.5 rounded-xl sm:p-1 sm:max-w-full">
        {/* A phone keeps the buttons and drops the address, so all of this is one row. */}
        <span dir="ltr" className="tabular min-w-0 flex-1 truncate ps-3 pe-2 text-[14px] font-medium max-sm:hidden">
          {url.replace(/^https?:\/\//, "")}
        </span>
        <Button variant="ghost" size="icon-sm" className="max-sm:size-11 pointer-coarse:size-11" onClick={copy} title={tp("copyLink")} aria-label={tp("copyLink")}>
          <Copy />
        </Button>
        <EventQrCodeDialog
          url={url}
          eventName={name}
          trigger={
            <Button variant="ghost" size="icon-sm" className="max-sm:size-11 pointer-coarse:size-11" title={tp("showQr")} aria-label={tp("showQr")}>
              <QrCode />
            </Button>
          }
        />
        {open ? (
          <Button variant="ghost" size="icon-sm" className="max-sm:size-11 pointer-coarse:size-11" asChild>
            <a href={url} target="_blank" rel="noopener noreferrer" title={tp("openEvent")} aria-label={tp("openEvent")}>
              <ExternalLink />
            </a>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

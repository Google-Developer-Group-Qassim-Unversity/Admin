"use client";

import { useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import * as React from "react";
import {
  Info,
  Link2,
  FolderUp,
  Users,
  ClipboardCheck,
  Coins,
  Pencil,
  CalendarX,
  CalendarDays,
  Globe,
  MapPin,
  Building2,
  Copy,
  QrCode,
  ExternalLink,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/page-title";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { EventQrCodeDialog } from "@/components/event-qr-code-dialog";
import { RegistrationBadge, StatusBadge } from "@/components/status-badge";
import { EventPoster, posterUrl, useDepartmentName, useEventDates } from "@/components/event-bits";
import { resolveLifecycleState } from "@/lib/event-lifecycle";
import { getEffectiveEndDate, parseLocalDateTime } from "@/lib/utils";
import { config } from "@/lib/config";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { EventProvider } from "@/contexts/event-context";
import { useEvent } from "@/hooks/use-event";
import { ApiRequestError } from "@/lib/api/errors";
import { useTranslations } from "next-intl";

const TAB_ITEMS = [
  { value: "info", key: "info", icon: Info, path: "" },
  { value: "content", key: "content", icon: FolderUp, path: "/content" },
  { value: "manage", key: "manage", icon: Link2, path: "/manage" },
  { value: "responses", key: "responses", icon: Users, path: "/responses" },
  { value: "attendance", key: "attendance", icon: ClipboardCheck, path: "/attendance" },
  { value: "points", key: "points", icon: Coins, path: "/points" },
  { value: "edit", key: "edit", icon: Pencil, path: "/edit" },
] as const;

function HeadFact({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <span className="flex min-w-0 items-start gap-2">
      <Icon className="mt-[3px] size-[17px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** Brings the active tab into view when the strip is scrolled sideways. */
function scrollIntoViewOnMount(el: HTMLAnchorElement | null) {
  const scroll = () => el?.scrollIntoView({ block: "nearest", inline: "center" });
  scroll();
  // Tabs change width when the web font arrives, which can push the last one off again.
  void document.fonts?.ready.then(scroll);
}

function TabSkeleton({ w }: { w: string }) {
  return (
    <div className="flex items-center gap-2">
      <Skeleton className="size-4" />
      <Skeleton className={`h-4 ${w}`} />
    </div>
  );
}

export function EventLayoutContent({ eventId, children }: { eventId: string; children: React.ReactNode }) {
  const t = useTranslations("eventLayout");
  const tp = useTranslations("publishItem");
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const { data: event, isLoading, error, refetch } = useEvent(eventId);
  const dates = useEventDates();
  const departmentName = useDepartmentName();
  const [now] = React.useState(() => Date.now());

  const backHref = searchParams.get("from") === "points" ? "/points" : "/events";
  const backLabel = searchParams.get("from") === "points" ? t("backToPoints") : t("backToEvents");

  const isActiveTab = (tabPath: string) => {
    if (tabPath === "") {
      return pathname === `/events/${eventId}` || pathname === `/events/${eventId}/`;
    }
    return pathname === `/events/${eventId}${tabPath}`;
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full lg:mx-0 max-w-[1400px] flex-col gap-5" aria-busy="true">
        <Skeleton className="h-9 w-2/3 max-w-lg lg:hidden" />
        <div className="bg-card border-line rounded-xl border">
          <div className="flex items-center gap-5 p-4">
            <Skeleton className="aspect-[4/5] w-20 rounded-[16px] lg:w-[104px]" />
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-6 w-40 rounded-full" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
          </div>
          <div className="border-line flex gap-6 overflow-hidden border-t p-4">
            {["w-24", "w-36", "w-28", "w-20", "w-24"].map((w, i) => (
              <TabSkeleton key={i} w={w} />
            ))}
          </div>
        </div>
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  if (error && !(error instanceof ApiRequestError && error.isNotFound)) {
    return (
      <Alert variant="destructive" className="mx-auto max-w-2xl">
        <CalendarX className="size-4" />
        <AlertTitle>{t("errorPrefix", { message: error.message })}</AlertTitle>
      </Alert>
    );
  }

  if (error || !event) {
    return (
      <Empty className="min-h-[60vh]">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CalendarX />
          </EmptyMedia>
          <EmptyTitle>{t("eventNotFound")}</EmptyTitle>
          <EmptyDescription>{t("eventNotFoundDescription")}</EmptyDescription>
        </EmptyHeader>
        <Button asChild>
          <Link href="/events">{t("goBackToEvents")}</Link>
        </Button>
      </Empty>
    );
  }

  const start = parseLocalDateTime(event.start_datetime);
  const end = getEffectiveEndDate(start, parseLocalDateTime(event.end_datetime));
  const dept = departmentName(event);
  const poster = posterUrl(event);
  const lifecycle = resolveLifecycleState(event, now);
  const showRegistrationBadge = lifecycle === "upcoming" || lifecycle === "live";
  // A draft the events pipeline holds has no public page yet.
  const showPublicLink = !event.in_pipeline_request_id;
  const eventUrl = `${config.memberAppUrl}/events/${event.id}`;
  const displayUrl = eventUrl.replace(/^https?:\/\//, "");

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(eventUrl);
      toast.success(tp("linkCopied"));
    } catch {
      toast.error(tp("copyFailed"));
    }
  };

  return (
    <EventProvider event={event} isLoading={isLoading} error={error} refetch={refetch}>
      <div className="mx-auto flex w-full lg:mx-0 max-w-[1400px] flex-col">
        <PageTitle title={<bdi>{event.name}</bdi>} back={{ href: backHref, label: backLabel }} className="max-lg:mb-3" />

        {/* One card: what the event is, its public link, and its tabs at the foot.
            The tabs are their own element so they can stick under the top bar on
            phones, and switching never needs a scroll back up. */}
        <header className="bg-card border-line flex flex-col gap-4 rounded-t-xl border border-b-0 p-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6 lg:p-[18px]">
          <div className="flex min-w-0 flex-1 items-start gap-4 lg:items-center lg:gap-5">
            {poster ? (
              <a
                href={poster}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("openPoster")}
                title={t("openPoster")}
                className="focus-visible:outline-ring shrink-0 rounded-[16px] outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <EventPoster event={event} sizes="112px" className="w-20 rounded-[16px] lg:w-[104px]" />
              </a>
            ) : (
              <EventPoster event={event} sizes="112px" iconClassName="size-7" className="w-20 rounded-[16px] lg:w-[104px]" />
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge event={event} now={now} />
                {showRegistrationBadge ? <RegistrationBadge event={event} now={now} variant="pill" /> : null}
              </div>
              <div className="text-ink-2 flex flex-col gap-x-5 gap-y-1.5 text-[14px] lg:flex-row lg:flex-wrap lg:items-center">
                <HeadFact icon={CalendarDays}>
                  <span className="tabular">{dates.range(start, end)}</span>
                </HeadFact>
                {event.location ? (
                  <HeadFact icon={event.location_type === "online" ? Globe : MapPin}>
                    <bdi>{event.location}</bdi>
                  </HeadFact>
                ) : null}
                {dept ? (
                  <HeadFact icon={Building2}>
                    <bdi>{dept}</bdi>
                  </HeadFact>
                ) : null}
              </div>
            </div>
          </div>

          {showPublicLink ? (
            <div
              aria-label={tp("eventLink")}
              className="bg-surface-2 flex w-full shrink-0 items-center gap-0.5 rounded-lg p-1 lg:w-[350px]"
            >
              <span
                dir="ltr"
                className="tabular min-w-0 flex-1 truncate ps-3 text-[14px] font-medium"
              >
                {displayUrl}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                className="hover:bg-surface-3"
                onClick={handleCopyLink}
                title={tp("copyLink")}
                aria-label={tp("copyLink")}
              >
                <Copy />
              </Button>
              <EventQrCodeDialog
                url={eventUrl}
                eventName={event.name}
                trigger={
                  <Button variant="ghost" size="icon-sm" className="hover:bg-surface-3" title={tp("showQr")} aria-label={tp("showQr")}>
                    <QrCode />
                  </Button>
                }
              />
              {event.status === "published" ? (
                <Button variant="ghost" size="icon-sm" className="hover:bg-surface-3" asChild>
                  <a
                    href={eventUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tp("openEvent")}
                    aria-label={tp("openEvent")}
                  >
                    <ExternalLink />
                  </a>
                </Button>
              ) : null}
            </div>
          ) : null}
        </header>

        <nav
          aria-label={t("tabsLabel")}
          className="bg-card border-line sticky top-[calc(3.75rem+env(safe-area-inset-top))] z-30 mb-4 overflow-hidden rounded-b-xl border px-1.5 sm:mb-[18px] md:static lg:px-2.5"
        >
          <div className="no-scrollbar flex gap-1 overflow-x-auto overscroll-x-contain">
            {TAB_ITEMS.filter(
              (tab) =>
                // A draft the events pipeline holds is edited from its request, not here.
                tab.value !== "edit" || !event.in_pipeline_request_id,
            ).map((tab) => {
              const isActive = isActiveTab(tab.path);
              const href = `/events/${eventId}${tab.path}`;
              return (
                <Link
                  key={tab.value}
                  href={href}
                  prefetch
                  aria-current={isActive ? "page" : undefined}
                  ref={isActive ? scrollIntoViewOnMount : undefined}
                  className={`focus-visible:outline-ring relative flex min-h-12 shrink-0 items-center gap-2 px-3 text-sm whitespace-nowrap transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 ${
                    isActive ? "text-foreground font-bold" : "text-ink-2 hover:text-foreground font-medium"
                  }`}
                >
                  <tab.icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  {t(`tabs.${tab.key}`)}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="bg-foreground absolute inset-x-2 bottom-0 h-[3px] rounded-t-full"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex flex-col gap-6">{children}</div>
      </div>
    </EventProvider>
  );
}

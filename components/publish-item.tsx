"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  AlertTriangle,
  Ban,
  Calendar,
  ClipboardCheck,
  Ellipsis,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  Lock,
  RotateCcw,
  Route,
  Undo2,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EventAction } from "@/components/event-action";
import type { StateTone } from "@/components/gdg";
import {
  useCancelEvent,
  usePublishEvent,
  useUnpublishEvent,
  useUpdateEventRegistration,
} from "@/hooks/use-event";
import { useAccess } from "@/hooks/use-access";
import { resolveEffectiveRegistration, resolveEventPhase } from "@/lib/event-lifecycle";
import { useFormatters } from "@/lib/format";
import { config } from "@/lib/config";
import { cn } from "@/lib/utils";
import type { Event, GoogleFormData, RegistrationStatus } from "@/lib/api-types";

interface PublishItemProps {
  event: Event;
  formData: GoogleFormData | null;
  onEventChange: () => void;
}

/**
 * Whether members can see the event, as one card: where it stands, the one
 * next move (publish, open or close registration, attendance, restore), and a
 * menu for the rest (publish without registration, move to draft, cancel).
 */
export function PublishItem({ event, formData, onEventChange }: PublishItemProps) {
  const t = useTranslations("publishItem");
  const tm = useTranslations("eventManage");
  const tr = useTranslations("eventManage.registration");
  const tc = useTranslations("common.actions");
  const fmt = useFormatters();
  const { can } = useAccess();
  const canEdit = can("events.edit", event.department_id);

  const publishEvent = usePublishEvent();
  const unpublishEvent = useUnpublishEvent();
  const cancelEvent = useCancelEvent();
  const updateRegistration = useUpdateEventRegistration();

  const [pendingAction, setPendingAction] = React.useState<
    "publishOpen" | "publishOnly" | "unpublish" | "cancel" | "restorePublish" | "restoreDraft" | "reg" | null
  >(null);
  const [unpublishDialogOpen, setUnpublishDialogOpen] = React.useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = React.useState(false);

  const isBusy =
    publishEvent.isPending ||
    unpublishEvent.isPending ||
    cancelEvent.isPending ||
    updateRegistration.isPending;

  const requiresRegistration = (formData?.formType ?? event.form_type ?? "registration") !== "none";
  const phase = resolveEventPhase(event);
  const effectiveReg = formData?.effectiveRegistrationStatus ?? resolveEffectiveRegistration(event);
  const eventUrl = `${config.memberAppUrl}/events/${event.id}`;

  const handlePublish = async (openRegistration?: boolean) => {
    const actionKey =
      openRegistration === true
        ? "publishOpen"
        : event.status === "cancelled"
          ? "restorePublish"
          : "publishOnly";
    setPendingAction(actionKey);
    try {
      await publishEvent.mutateAsync({ id: event.id, openRegistration });
      toast.success(
        event.status === "cancelled"
          ? t("restoredPublishedSuccess")
          : openRegistration === true
            ? t("publishedAndOpenedSuccess")
            : t("publishedSuccess"),
      );
      onEventChange();
    } catch (error) {
      toast.error(t("publishFailed"), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setPendingAction(null);
    }
  };

  const handleUnpublish = async () => {
    const actionKey = event.status === "cancelled" ? "restoreDraft" : "unpublish";
    setPendingAction(actionKey);
    try {
      await unpublishEvent.mutateAsync(event.id);
      toast.success(event.status === "cancelled" ? t("restoredDraftSuccess") : t("unpublishedSuccess"));
      setUnpublishDialogOpen(false);
      onEventChange();
    } catch (error) {
      toast.error(t("unpublishFailed"), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setPendingAction(null);
    }
  };

  const handleCancel = async () => {
    setPendingAction("cancel");
    try {
      await cancelEvent.mutateAsync(event.id);
      toast.success(t("cancelledSuccess"));
      setCancelDialogOpen(false);
      onEventChange();
    } catch (error) {
      toast.error(t("cancelFailed"), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setPendingAction(null);
    }
  };

  const handleRegistrationStatus = async (target: RegistrationStatus) => {
    setPendingAction("reg");
    try {
      await updateRegistration.mutateAsync({
        id: event.id,
        data: { registration_status: target },
      });
      toast.success(target === "open" ? tr("openedToast") : tr("closedToast"));
      onEventChange();
    } catch (error) {
      toast.error(tr("updateFailed"), {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setPendingAction(null);
    }
  };

  // The card's tone and copy
  let stateTone: StateTone = "yellow";
  let cardTitle = t("draftTitle");
  let cardSubtitle = t("draftDescription");
  let cardStamp: string | null = null;

  if (event.status === "cancelled") {
    stateTone = "gray";
    cardTitle = t("cancelledTitle");
    cardSubtitle = t("cancelledDescription");
    cardStamp = event.cancelled_at ? t("cancelledAt", { date: fmt.dateTime(event.cancelled_at) }) : null;
  } else if (event.status === "draft") {
    stateTone = "yellow";
    cardTitle = t("draftTitle");
    cardSubtitle = t("draftDescription");
  } else if (phase === "ended") {
    stateTone = "gray";
    cardTitle = t("endedTitle");
    cardSubtitle = t("endedSubtitle");
    cardStamp = event.published_at ? t("publishedAt", { date: fmt.dateTime(event.published_at) }) : null;
  } else if (phase === "live") {
    stateTone = "green";
    cardTitle = t("liveTitle");
    cardSubtitle = !requiresRegistration
      ? t("liveFreeSubtitle")
      : effectiveReg === "open"
        ? t("liveOpenSubtitle")
        : t("liveClosedSubtitle");
    cardStamp = event.published_at ? t("publishedAt", { date: fmt.dateTime(event.published_at) }) : null;
  } else {
    cardStamp = event.published_at ? t("publishedAt", { date: fmt.dateTime(event.published_at) }) : null;
    // Out and running by itself: nothing here asks for the reader.
    if (!requiresRegistration) {
      stateTone = "blue";
      cardTitle = t("publishedFreeTitle");
      cardSubtitle = t("publishedFreeSubtitle");
    } else if (effectiveReg === "open") {
      stateTone = "blue";
      cardTitle = t("publishedOpenTitle");
      cardSubtitle = t("publishedOpenSubtitle");
    } else if (effectiveReg === "not_open") {
      stateTone = "yellow";
      cardTitle = t("publishedNotOpenTitle");
      cardSubtitle = t("publishedNotOpenSubtitle");
    } else {
      stateTone = "gray";
      cardTitle = t("publishedClosedTitle");
      cardSubtitle = t("publishedClosedSubtitle");
    }
  }

  // A draft an events-pipeline request still holds: it is set up and published from the request.
  const heldBy = event.status === "draft" ? (event.in_pipeline_request_id ?? null) : null;
  if (heldBy) stateTone = "gray";

  const isDraftPastDate = event.status === "draft" && phase === "ended";
  const showOverflowMenu =
    canEdit &&
    ((event.status === "draft" && requiresRegistration) || event.status === "published");
  // Everyone reads where the event stands; only who can act on it gets a button.
  const showPrimary =
    canEdit ||
    (event.status === "published" &&
      (phase === "live" ? can("attendance.take", event.department_id) : phase !== "ended" && !requiresRegistration));

  const renderPrimaryAction = () => {
    if (event.status === "cancelled") {
      return (
        <>
          <Button
            variant="default"
            className="flex-1 sm:flex-none"
            disabled={isBusy}
            onClick={() => handlePublish()}
          >
            {pendingAction === "restorePublish" ? (
              <>
                <Loader2 className="animate-spin" />
                {t("restoring")}
              </>
            ) : (
              <>
                <RotateCcw />
                {t("restoreAndPublish")}
              </>
            )}
          </Button>
          <Button
            variant="outline"
            className="bg-card flex-1 sm:flex-none"
            disabled={isBusy}
            onClick={handleUnpublish}
          >
            {pendingAction === "restoreDraft" ? (
              <>
                <Loader2 className="animate-spin" />
                {t("restoring")}
              </>
            ) : (
              <>
                <Undo2 />
                {t("restoreAsDraft")}
              </>
            )}
          </Button>
        </>
      );
    }

    if (event.status === "draft") {
      return (
        <Button
          variant="default"
          className="flex-1 sm:flex-none"
          disabled={isBusy}
          onClick={() => handlePublish(requiresRegistration ? true : undefined)}
        >
          {pendingAction === "publishOpen" || pendingAction === "publishOnly" ? (
            <>
              <Loader2 className="animate-spin" />
              {t("publishing")}
            </>
          ) : (
            <>
              <Globe />
              {requiresRegistration ? t("publishAndOpen") : t("publishEvent")}
            </>
          )}
        </Button>
      );
    }

    if (phase === "ended") {
      return (
        <Button asChild className="flex-1 sm:flex-none">
          <Link href={`/events/${event.id}/edit`}>
            <Calendar />
            {t("editDates")}
          </Link>
        </Button>
      );
    }

    if (phase === "live") {
      return (
        <Button asChild className="flex-1 sm:flex-none">
          <Link href={`/events/${event.id}/attendance`}>
            <ClipboardCheck />
            {t("openAttendance")}
          </Link>
        </Button>
      );
    }

    if (!requiresRegistration) {
      return (
        <Button asChild className="flex-1 sm:flex-none">
          <a href={eventUrl} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            {t("openPublicPage")}
          </a>
        </Button>
      );
    }

    if (effectiveReg === "open") {
      return (
        <Button
          className="flex-1 sm:flex-none"
          disabled={isBusy}
          onClick={() => handleRegistrationStatus("closed")}
        >
          {pendingAction === "reg" ? (
            <>
              <Loader2 className="animate-spin" />
              {tr("updating")}
            </>
          ) : (
            <>
              <Lock />
              {tr("closeNow")}
            </>
          )}
        </Button>
      );
    }

    return (
      <Button
        className="flex-1 sm:flex-none"
        disabled={isBusy}
        onClick={() => handleRegistrationStatus("open")}
      >
        {pendingAction === "reg" ? (
          <>
            <Loader2 className="animate-spin" />
            {tr("updating")}
          </>
        ) : (
          <>
            <Unlock />
            {effectiveReg === "not_open" ? tr("openRegistration") : tr("reopenRegistration")}
          </>
        )}
      </Button>
    );
  };

  // Waiting on someone or happening now goes in the event's header; the rest is a quiet card.
  const asks = stateTone === "yellow" || stateTone === "green" ? stateTone : null;
  const pastDate = (
    <>
            {isDraftPastDate && canEdit ? (
              <div className="bg-red-soft text-red-ink flex flex-col gap-2 rounded-lg p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{t("draftPastDateWarning", { date: fmt.dateTime(event.end_datetime) })}</p>
                </div>
                <Button variant="outline" size="sm" className="w-full shrink-0 sm:w-auto" asChild>
                  <Link href={`/events/${event.id}/edit`}>{t("editDates")}</Link>
                </Button>
              </div>
            ) : null}
    </>
  );
  const actions = (
    <>
              {showPrimary ? renderPrimaryAction() : null}
  
              {showOverflowMenu ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={isBusy}
                      aria-label={t("moreActions")}
                      title={t("moreActions")}
                      className="shrink-0"
                    >
                      <Ellipsis />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {event.status === "draft" && requiresRegistration ? (
                      <DropdownMenuItem onClick={() => handlePublish(false)}>
                        <Eye />
                        {t("publishOnly")}
                      </DropdownMenuItem>
                    ) : null}
  
                    {event.status === "published" && phase === "live" && requiresRegistration ? (
                      <DropdownMenuItem
                        onClick={() => handleRegistrationStatus(effectiveReg === "open" ? "closed" : "open")}
                      >
                        {effectiveReg === "open" ? <Lock /> : <Unlock />}
                        {effectiveReg === "open" ? tr("closeNow") : tr("openRegistration")}
                      </DropdownMenuItem>
                    ) : null}
  
                    {event.status === "published" ? (
                      <>
                        <DropdownMenuItem onClick={() => setUnpublishDialogOpen(true)}>
                          <Undo2 />
                          {t("moveToDraft")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => setCancelDialogOpen(true)}>
                          <Ban />
                          {t("cancelEvent")}
                        </DropdownMenuItem>
                      </>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
    </>
  );

  return (
    <div className="flex flex-col gap-4 empty:hidden">
      {heldBy ? (
        <InPipelineNotice requestId={heldBy} />
      ) : (
        asks ? (
          <EventAction id="manage-publication" tone={asks} title={cardTitle} hint={cardSubtitle} actions={actions}>
            {pastDate}
          </EventAction>
        ) : (
          <section aria-labelledby="manage-publication" className="panel flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <div className="min-w-0 flex-1 basis-60">
                <h2 id="manage-publication" className="text-[19px] leading-snug font-bold">
                  {cardTitle}
                </h2>
                <p className="text-ink-2 text-[15px]">
                  {cardSubtitle} {cardStamp ? <span className="tabular">{cardStamp}</span> : null}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 empty:hidden max-sm:w-full">{actions}</div>
            </div>
            {pastDate}
          </section>
        )
      )}

      {/* Confirm unpublish (move back to draft) */}
      <AlertDialog
        open={unpublishDialogOpen}
        onOpenChange={(open) => {
          if (!unpublishEvent.isPending) setUnpublishDialogOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("unpublishConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("unpublishConfirmDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={unpublishEvent.isPending}>{tc("cancel")}</AlertDialogCancel>
            <Button onClick={handleUnpublish} disabled={unpublishEvent.isPending}>
              {unpublishEvent.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t("unpublishing")}
                </>
              ) : (
                <>
                  <Undo2 />
                  {t("moveToDraft")}
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm cancel event */}
      <AlertDialog
        open={cancelDialogOpen}
        onOpenChange={(open) => {
          if (!cancelEvent.isPending) setCancelDialogOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("cancelConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p>{t("cancelConfirmIntro")}</p>
                <ul className="list-disc space-y-1 ps-5">
                  <li>{t("cancelConsequenceRegistration")}</li>
                  <li>{t("cancelConsequenceNotify")}</li>
                  <li>{t("cancelConsequencePoints")}</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelEvent.isPending}>{tc("cancel")}</AlertDialogCancel>
            <Button variant="danger" onClick={handleCancel} disabled={cancelEvent.isPending}>
              {cancelEvent.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t("cancelling")}
                </>
              ) : (
                <>
                  <Ban />
                  {t("cancelConfirmButton")}
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/**
 * A draft an events-pipeline request still holds (GDG-56): it is set up and
 * published from that request, so the Events page points there instead.
 */
export function InPipelineNotice({ requestId }: { requestId: string }) {
  const t = useTranslations("publishItem");
  return (
    <section
      aria-labelledby="manage-publication"
      className="bg-surface-2 mb-4 flex flex-col gap-3 rounded-xl px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="manage-publication" className="text-[16px] font-bold">
          {t("inPipelineTitle")}
        </h2>
        <p className="text-ink-2 text-sm">{t("inPipelineDescription")}</p>
      </div>
      <Button asChild className="shrink-0 max-sm:w-full">
        <Link href={`/pipeline/requests/${requestId}?step=publish`}>
          <Route />
          {t("openRequest")}
        </Link>
      </Button>
    </section>
  );
}

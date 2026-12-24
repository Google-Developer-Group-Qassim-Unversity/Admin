"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Copy, Ellipsis, Eye, Globe, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { FloodCard } from "@/components/flood-card";
import { ShapeRow } from "@/components/shapes";
import { BehalfFrame, useBehalfOf } from "@/components/pipeline/roles";
import { useDepartmentName } from "@/components/pipeline/shared";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { usePublishRequest } from "@/hooks/use-pipeline";
import { useAccess } from "@/hooks/use-access";
import type { EventRequestDetail } from "@/lib/pipeline-types";
import { config } from "@/lib/config";
import { isolate } from "@/lib/format";

/**
 * The publish card. The request's draft event goes live as it stands: what the
 * teams handed over plus the department's settings, with no admin review after
 * it. Like the Events page, the primary action publishes and opens registration;
 * publishing without opening it sits in the overflow. The button asks first.
 *
 * Before the teams finish, the department sees a quiet card saying when it can
 * publish; a super admin may publish early, set apart in a BehalfFrame.
 */
export function PublishPanel({ request }: { request: EventRequestDetail }) {
  const t = useTranslations("pipeline.publish");
  const { can } = useAccess();
  const publish = usePublishRequest(request.id);
  const departmentName = useDepartmentName();
  const behalf = useBehalfOf({ kind: "department", department: request.department });
  // Which publish the dialog is confirming: with registration opening, or without.
  const [asking, setAsking] = React.useState<null | { openRegistration: boolean }>(null);
  const [checked, setChecked] = React.useState(false);

  if (request.stage === "published" && request.event_id) {
    return <Published eventId={request.event_id} />;
  }
  if (request.stage === "cancelled") return null;

  const early = request.stage !== "ready";
  if (!request.actions.can_publish) {
    // The department, before the teams finish: nothing to press yet.
    if (!behalf && can("pipeline.request", request.department.id) && early) {
      return (
        <div className="bg-surface-2 ring-line rounded-xl px-4 py-3.5 ring-1 sm:px-5">
          <p className="text-[15px] font-bold">{t("waitingTitle")}</p>
        </div>
      );
    }
    return null;
  }

  // An event without registration (open attendance) just publishes.
  const takesRegistrations = request.event?.takes_registrations ?? request.details.registration !== "none";

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setAsking(null);
      setChecked(false);
    }
  };

  const onPublish = async () => {
    if (!asking) return;
    try {
      await publish.mutateAsync({ openRegistration: asking.openRegistration });
      toast.success(asking.openRegistration && takesRegistrations ? t("publishedOpen") : t("published"));
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("failed"));
    }
  };

  const actions = (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="default"
        size="xl"
        className="max-sm:flex-1"
        onClick={() => setAsking({ openRegistration: true })}
        disabled={publish.isPending}
      >
        {publish.isPending ? <Loader2 className="animate-spin" /> : <Globe />}
        {behalf ? t("buttonFor") : takesRegistrations ? t("buttonOpen") : t("button")}
      </Button>
      {takesRegistrations ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              disabled={publish.isPending}
              aria-label={t("more")}
              title={t("more")}
              className="bg-card text-foreground shrink-0"
            >
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setAsking({ openRegistration: false })}>
              <Eye />
              {t("publishOnly")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );

  const department = isolate(departmentName(request.department));
  const dialog = (
    <AlertDialog open={asking !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <TriangleAlert className="text-red-ink size-5 shrink-0" />
            {early ? t("confirmEarlyTitle") : t("confirmTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              <p>{asking?.openRegistration && takesRegistrations ? t("confirmBodyOpen") : t("confirmBody")}</p>
              {early || behalf ? (
                <p className="text-red-ink font-medium">{t(early ? "confirmEarly" : "confirmFor", { name: department })}</p>
              ) : null}
              <p className="text-foreground font-medium">{t("confirmFinal")}</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex min-h-11 items-start gap-2.5">
          <Checkbox id="publish-checked" checked={checked} onCheckedChange={(v) => setChecked(v === true)} className="mt-0.5" />
          <Label htmlFor="publish-checked" className="text-sm leading-snug font-normal">
            {t("confirmCheck")}
          </Label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("confirmCancel")}</AlertDialogCancel>
          <Button variant="default" onClick={onPublish} disabled={!checked || publish.isPending}>
            {publish.isPending ? <Loader2 className="animate-spin" /> : <Globe />}
            {asking?.openRegistration && takesRegistrations ? t("confirmButtonOpen") : t("confirmButton")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  // A super admin publishing someone else's event: theirs to publish, and maybe not ready yet.
  if (behalf) {
    return (
      <BehalfFrame
        party={behalf}
        aria-labelledby="publish-title"
        title={<span id="publish-title">{early ? t("titleEarly") : t("titleFor")}</span>}
        note={early ? t("hintEarly") : t("hintFor")}
        actions={
          <>
            {actions}
            {dialog}
          </>
        }
      />
    );
  }

  return (
    <FloodCard tone="yellow" aria-labelledby="publish-title" className="@container">
      <div className="flex items-center gap-6 p-6 @max-[560px]:flex-col-reverse @max-[560px]:items-start sm:p-8">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 id="publish-title" className="text-[25px] leading-tight font-black text-balance sm:text-[30px]">
            {early ? t("titleEarly") : t("title")}
          </h2>
          <p className="text-[16px] font-medium">{early ? t("hintEarly") : t("hint")}</p>
          <div className="pt-3">{actions}</div>
        </div>
        <ShapeRow className="w-36 shrink-0" />
      </div>
      {dialog}
    </FloodCard>
  );
}

/** It is out: said large, with the link that goes to members right there. */
function Published({ eventId }: { eventId: number }) {
  const t = useTranslations("pipeline.publish");
  const { can } = useAccess();
  const url = `${config.memberAppUrl}/events/${eventId}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(t("failed"));
    }
  };
  return (
    <FloodCard tone="green" aria-labelledby="published-title" className="@container">
      <div className="flex items-center gap-6 p-6 @max-[560px]:flex-col-reverse @max-[560px]:items-start sm:p-8">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h2 id="published-title" className="text-[25px] leading-tight font-black sm:text-[30px]">
            {t("liveTitle")}
          </h2>
          <p className="text-[16px] font-medium">{t("liveHint")}</p>
          <div className="flex flex-wrap gap-2 pt-3">
            <Button size="xl" onClick={copy}>
              <Copy />
              {t("copyLink")}
            </Button>
            {can("events.view") ? (
              <Button asChild size="xl" variant="ghost">
                <Link href={`/events/${eventId}`}>{t("open")}</Link>
              </Button>
            ) : null}
          </div>
        </div>
        <ShapeRow className="w-36 shrink-0" />
      </div>
    </FloodCard>
  );
}

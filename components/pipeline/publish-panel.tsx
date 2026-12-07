"use client";

import * as React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Ellipsis, ExternalLink, Eye, Globe, Loader2, PartyPopper, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { Door } from "@/components/najdi";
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
import { isolate } from "@/lib/format";

/**
 * The publish door. The request's draft event goes live as it stands: what the
 * teams handed over plus the department's settings, with no admin review after
 * it. Like the Events page, the primary action publishes and opens registration;
 * publishing without opening it sits in the overflow. The button asks first.
 *
 * Before the teams finish, the department sees a quiet door saying when it can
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
    return (
      <Door tone="green" aria-label={t("published")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2.5 text-[15px] font-bold">
            <PartyPopper className="size-5 shrink-0" />
            {t("done", { id: request.event_id })}
          </span>
          {can("events.view") ? (
            <Button asChild variant="outline" className="text-on-door shadow-[inset_0_0_0_1.5px_currentColor] hover:bg-white/12">
              <Link href={`/events/${request.event_id}`}>
                <ExternalLink />
                {t("open")}
              </Link>
            </Button>
          ) : null}
        </div>
      </Door>
    );
  }
  if (request.stage === "cancelled") return null;

  const early = request.stage !== "ready";
  if (!request.actions.can_publish) {
    // The department, before the teams finish: nothing to press yet.
    if (!behalf && can("pipeline.request", request.department.id) && early) {
      return (
        <div className="bg-sunk ring-rule rounded-xl px-4 py-3.5 ring-1 sm:px-5">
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
        variant="green"
        size="lg"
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
            <TriangleAlert className="text-door-madder-ink size-5 shrink-0" />
            {early ? t("confirmEarlyTitle") : t("confirmTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              <p>{asking?.openRegistration && takesRegistrations ? t("confirmBodyOpen") : t("confirmBody")}</p>
              {early || behalf ? (
                <p className="text-door-madder-ink font-medium">{t(early ? "confirmEarly" : "confirmFor", { name: department })}</p>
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
          <Button variant="green" onClick={onPublish} disabled={!checked || publish.isPending}>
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
    <Door tone="ochre" aria-labelledby="publish-title">
      <h2 id="publish-title" className="font-display text-[21px] leading-tight font-semibold">
        {early ? t("titleEarly") : t("title")}
      </h2>
      <p className="text-sm font-medium">{early ? t("hintEarly") : t("hint")}</p>
      {actions}
      {dialog}
    </Door>
  );
}

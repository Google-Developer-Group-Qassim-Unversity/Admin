"use client";

import * as React from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { RegistrationSettings } from "@/components/events/registration-settings";
import { StateDot, type StateTone } from "@/components/gdg";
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
import { useUpdateEventRegistration } from "@/hooks/use-event";
import { errorMessage } from "@/lib/api/errors";
import type { Event, GoogleFormData } from "@/lib/api-types";
import { resolveEffectiveRegistration, resolveEventPhase } from "@/lib/event-lifecycle";
import { cn } from "@/lib/utils";

type State = "none" | "draft" | "cancelled" | "ended" | "open" | "notOpen" | "closed";

const TONE: Record<State, StateTone> = { none: "gray", draft: "gray", cancelled: "red", ended: "gray", open: "green", notOpen: "yellow", closed: "gray" };

/**
 * Whether people can register right now, the button that changes it, and how
 * they register (the form, open attendance, the meeting link) behind "settings".
 */
export function RegistrationStrip({
  event,
  formData,
  canOpen,
  canManage,
  startOpen,
  onChange,
}: {
  event: Event;
  formData: GoogleFormData | null;
  /** May open and close registration. */
  canOpen: boolean;
  /** May change the form. */
  canManage: boolean;
  /** Settings are unfolded from the start: nobody has registered yet, so this is the page's job. */
  startOpen: boolean;
  onChange: () => void;
}) {
  const t = useTranslations("applicants.registration");
  const tc = useTranslations("common.actions");
  const update = useUpdateEventRegistration();
  const [settings, setSettings] = React.useState(startOpen);
  const [confirming, setConfirming] = React.useState(false);
  const id = React.useId();

  const registration = formData?.effectiveRegistrationStatus ?? resolveEffectiveRegistration(event);
  const state: State =
    (formData?.formType ?? event.form_type) === "none"
      ? "none"
      : event.status !== "published"
        ? event.status
        : resolveEventPhase(event) === "ended"
          ? "ended"
          : registration === "open"
            ? "open"
            : registration === "not_open"
              ? "notOpen"
              : "closed";
  const toggles = canOpen && (state === "open" || state === "notOpen" || state === "closed");
  const opening = state !== "open";

  const change = () =>
    update.mutate(
      { id: event.id, data: { registration_status: opening ? "open" : "closed" } },
      {
        onSuccess: () => {
          toast.success(t(opening ? "opened" : "closedDone"));
          setConfirming(false);
          onChange();
        },
        onError: (error) => toast.error(errorMessage(error, t("failed"))),
      },
    );

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <div className="panel flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* On a phone the button says the rest, and the applicants start sooner. */}
        <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
          <StateDot tone={TONE[state]} className="mt-2 size-3" />
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="text-[17px] font-extrabold">
              {t(`state.${state}.title`)}
            </h2>
            <p className={cn("text-ink-2 text-[14px] text-pretty", toggles && "max-sm:hidden")}>{t(`state.${state}.body`)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:*:flex-1">
          {toggles ? (
            <Button variant={state === "notOpen" ? "default" : "outline"} onClick={() => (opening ? change() : setConfirming(true))} disabled={update.isPending}>
              {update.isPending ? <Loader2 className="animate-spin" /> : null}
              {t(opening ? "open" : "close")}
            </Button>
          ) : null}
          {canManage ? (
            <Button variant="ghost" aria-expanded={settings} aria-controls={`${id}-settings`} onClick={() => setSettings((was) => !was)}>
              {t("settings")}
              <ChevronDown className={cn("transition-transform motion-reduce:transition-none", settings && "rotate-180")} />
            </Button>
          ) : null}
        </div>
      </div>
      {canManage && settings ? (
        <div id={`${id}-settings`} className="flex flex-col gap-3">
          <RegistrationSettings />
        </div>
      ) : null}

      <AlertDialog open={confirming} onOpenChange={(open) => !update.isPending && setConfirming(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("closeTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("closeBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={update.isPending}>{tc("cancel")}</AlertDialogCancel>
            <Button onClick={change} disabled={update.isPending}>
              {update.isPending ? <Loader2 className="animate-spin" /> : null}
              {t("close")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

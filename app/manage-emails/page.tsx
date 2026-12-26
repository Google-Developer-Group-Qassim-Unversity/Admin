"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Award, MailWarning, SquarePen } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { FloodCard } from "@/components/flood-card";
import { EmptyLine } from "@/components/gdg";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useAccess } from "@/hooks/use-access";
import { sendKeys } from "@/hooks/use-email-sends";
import { useFailedEmails } from "@/hooks/use-failed-emails";
import type { Send, SendDetail, SendKindFilter, SendsFilters } from "@/lib/api-types";
import { recipientsMissed } from "@/lib/failed-sends";
import { isolate } from "@/lib/format";

import { ComposerSheet, type ComposerStart } from "./composer-sheet";
import { PersonLookup, type Person } from "./person-lookup";
import { KIND_FILTERS, useSendTitle } from "./send-bits";
import { SendCertificatesTab } from "./send-certificates-tab";
import { SendDetailsSheet } from "./send-details-sheet";
import { SendsFeed } from "./sends-feed";

/** Message keys under `manageEmails.filters` for each chip. */
const FILTER_KEY: Record<SendKindFilter, string> = {
  campaign: "campaign",
  certificate: "certificate",
  acceptance: "acceptance",
  "event-message": "eventMessage",
  direct: "direct",
  "team-notification": "teamNotification",
};

/**
 * Mail: the club's outbox. Most mail goes out from the event pages; this page
 * answers "what went out, did it go out, did this person get it?", and is
 * where an admin writes a campaign or issues a manual certificate.
 */
export default function ManageEmailsPage() {
  const t = useTranslations("manageEmails");
  const { can } = useAccess();
  const [kind, setKind] = React.useState<SendKindFilter | undefined>();
  const [person, setPerson] = React.useState<Person | null>(null);
  const [openSendId, setOpenSendId] = React.useState<number | null>(null);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const detailsTrigger = React.useRef<HTMLElement | null>(null);
  const certificateTrigger = React.useRef<HTMLButtonElement | null>(null);
  const composerTrigger = React.useRef<HTMLButtonElement | null>(null);
  // undefined: closed; null: a blank email; otherwise a past send used as the start.
  const [composer, setComposer] = React.useState<ComposerStart | null | undefined>();
  const [certificateOpen, setCertificateOpen] = React.useState(false);

  const canWrite = can("emails.blast") || can("emails.direct");
  const canCertify = can("certificates.manual");
  const canSeeLog = can("emails.logs");

  const failed = useFailedEmails(canSeeLog);

  const filters = React.useMemo<SendsFilters>(
    () => ({
      kind,
      member_id: person?.member_id,
      email: person?.email,
    }),
    [kind, person],
  );

  const reuse = (send: SendDetail) => {
    if (!send.content) return;
    setDetailsOpen(false);
    setComposer({
      audience: send.kind === "campaign" ? "members" : "people",
      subject: send.content.subject ?? send.subject ?? "",
      previewText: send.content.preview_text ?? "",
      html: send.content.html_content ?? "",
      attachments: send.content.attachments,
    });
  };

  const openSend = (id: number) => {
    detailsTrigger.current = document.activeElement as HTMLElement;
    setOpenSendId(id);
    setDetailsOpen(true);
  };

  const showOutbox = () => { setKind(undefined); setPerson(null); };

  const emptyText = person
    ? t("feed.emptyPerson", { name: isolate(person.name) })
    : kind
      ? t("feed.emptyKind")
      : t("feed.empty");

  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[960px] flex-col gap-5">
      <PageHeader title={t("title")}>
        {canCertify && (
          <Button ref={certificateTrigger} variant="outline" onClick={() => setCertificateOpen(true)}>
            <Award />
            {t("issueCertificate")}
          </Button>
        )}
        {canWrite && (
          <Button ref={composerTrigger} onClick={() => setComposer(null)}>
            <SquarePen />
            {t("newEmail")}
          </Button>
        )}
      </PageHeader>

      {canSeeLog ? (
        <>
          {kind || person ? null : <FailedCard sends={failed} onOpen={openSend} />}

          <PersonLookup person={person} onPersonChange={setPerson} />

          <KindChips value={kind} onChange={setKind} />

          <SendsFeed filters={filters} emptyText={emptyText} onOpen={openSend} />
        </>
      ) : (
        <EmptyLine>{t("noLogAccess")}</EmptyLine>
      )}

      {canSeeLog && openSendId !== null && (
        <SendDetailsSheet key={openSendId} sendId={openSendId} open={detailsOpen} onClose={() => setDetailsOpen(false)} onReuse={reuse}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            // Reuse opens the composer while this drawer finishes closing.
            if (!document.querySelector('[data-slot="sheet-content"][data-state="open"]')) detailsTrigger.current?.focus();
          }} />
      )}
      {composer !== undefined && <ComposerSheet start={composer} onClose={() => setComposer(undefined)} onSent={showOutbox}
        onCloseAutoFocus={(event) => { event.preventDefault(); composerTrigger.current?.focus(); }} />}
      {canCertify && <CertificateSheet open={certificateOpen} onClose={() => setCertificateOpen(false)}
        onCloseAutoFocus={(event) => { event.preventDefault(); certificateTrigger.current?.focus(); }} />}
    </div>
  );
}

/** What did not arrive, before everything that did. Each line opens the send, where the addresses and the retry are. */
function FailedCard({ sends, onOpen }: { sends: Send[]; onOpen: (id: number) => void }) {
  const t = useTranslations("manageEmails.failed");
  const sendTitle = useSendTitle();
  if (!sends.length) return null;
  return (
    <FloodCard tone="red" aria-labelledby="failed-sends" className="p-5 sm:p-6">
      <h2 id="failed-sends" className="flex items-center gap-3 text-[22px] leading-tight font-black sm:text-[24px]">
        <MailWarning aria-hidden="true" className="size-7 shrink-0" />
        {t("title")}
      </h2>
      <ul className="divide-line mt-3 divide-y">
        {sends.map((send) => (
          <li key={send.id} className="relative flex items-center gap-3 py-3 last:pb-0">
            <span className="min-w-0 flex-1">
              <span className="cut-name line-clamp-2 text-[17px] leading-snug font-bold"><bdi>{sendTitle(send)}</bdi></span>
              <span className="text-ink-2 tabular block text-[15px]">{t("missed", { count: recipientsMissed(send) })}</span>
            </span>
            <Button variant="outline" className="after:absolute after:inset-0" onClick={() => onOpen(send.id)}>
              {t("open")}
              <span className="sr-only">{sendTitle(send)}</span>
            </Button>
          </li>
        ))}
      </ul>
    </FloodCard>
  );
}

/** One line of chips that scrolls sideways on a phone. "All" leaves team notifications out. */
function KindChips({ value, onChange }: { value: SendKindFilter | undefined; onChange: (k: SendKindFilter | undefined) => void }) {
  const t = useTranslations("manageEmails.filters");
  const locale = useLocale();
  const chip =
    "h-9 shrink-0 rounded-full px-4 text-sm font-bold pointer-coarse:h-11 bg-surface-2 text-ink-2 hover:bg-surface-3 hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";
  return (
    <ToggleGroup
      type="single"
      spacing={2}
      dir={locale === "ar" ? "rtl" : "ltr"}
      aria-label={t("label")}
      value={value ?? "all"}
      // Picking the chip that is already on would clear it; keep one always on.
      onValueChange={(v) => v && onChange(v === "all" ? undefined : (v as SendKindFilter))}
      className="no-scrollbar -mx-4 w-auto max-w-none justify-start overflow-x-auto overscroll-x-contain px-4 py-0.5 sm:mx-0 sm:px-0.5"
    >
      <ToggleGroupItem value="all" className={chip}>
        {t("all")}
      </ToggleGroupItem>
      {KIND_FILTERS.map((k) => (
        <ToggleGroupItem key={k} value={k} className={chip}>
          {t(FILTER_KEY[k])}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** The manual-certificate form (individual or a CSV batch), in a sheet over the outbox. */
function CertificateSheet({ open, onClose, onCloseAutoFocus }: { open: boolean; onClose: () => void; onCloseAutoFocus: React.ComponentProps<typeof SheetContent>["onCloseAutoFocus"] }) {
  const t = useTranslations("manageEmails");
  const tc = useTranslations("common.actions");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const onSent = ({ close }: { close: boolean }) => {
    void queryClient.invalidateQueries({ queryKey: sendKeys.all });
    if (close) onClose();
  };
  return (
    <Sheet open={open} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        onCloseAutoFocus={onCloseAutoFocus}
        side={locale === "ar" ? "left" : "right"}
        className="w-full! gap-0 sm:max-w-[min(960px,100vw)]!"
        closeLabel={tc("close")}
      >
        <SheetHeader className="border-line border-b p-4 pe-14 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
          <SheetTitle className="text-xl">{t("issueCertificate")}</SheetTitle>
          <SheetDescription>{t("issueCertificateHint")}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 sm:p-6">
          <SendCertificatesTab onSent={onSent} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

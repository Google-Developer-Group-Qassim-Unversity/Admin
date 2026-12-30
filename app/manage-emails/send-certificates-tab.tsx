"use client";

import * as React from "react";
import { AlertCircle, FileSpreadsheet, Send, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Event, CertificateLanguage, ManualCertificateRequest } from "@/lib/api-types";

import type { RecipientRow, EventFormData } from "./types";
import { CsvBatchPanel } from "./csv-batch-panel";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/lib/format";
import { SectionHead } from "@/components/gdg";
import { Combobox } from "@/components/ui/combobox";
import { RecipientRows, isCompleteRow } from "@/components/recipient-rows";
import { SheetFooter } from "@/components/ui/sheet";
import { Toggle } from "@/components/ui/toggle";

function toDateString(datetime: string): string {
  return datetime.slice(0, 10);
}

/**
 * Issue certificates by hand: to people picked or typed one by one, or to a
 * CSV batch. Opened from the Mail page's header, in a sheet. `onSent` runs once
 * a send is queued; `close` is false when part of a batch failed to queue, so
 * the sheet stays open on what failed.
 */
export function SendCertificatesTab({ onSent }: { onSent: (result: { close: boolean }) => void }) {
  const t = useTranslations("manageEmails.sendCertificates");
  const fmt = useFormatters();
  const tf = useTranslations("common.fields");
  const api = useApi();

  const [events, setEvents] = React.useState<Event[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [eventForm, setEventForm] = React.useState<EventFormData>({
    name: "",
    date: "",
    official: false,
  });

  const [recipients, setRecipients] = React.useState<RecipientRow[]>([]);

  const [language, setLanguage] = React.useState<CertificateLanguage>("ar");
  const [isSubmitting, setIsSubmitting] = React.useState(false);


  const validRecipientCount = recipients.filter(isCompleteRow).length;
  const isEventValid = eventForm.name.trim() && eventForm.date.trim();

  React.useEffect(() => {
    async function fetchEvents() {
      setIsLoading(true);
      setError(null);
      try {
        setEvents(await api.events.withCertificates());
      } catch (err) {
        setError(errorMessage(err, "An unexpected error occurred"));
      } finally {
        setIsLoading(false);
      }
    }
    fetchEvents();
  }, [api]);

  const handleSelectEvent = (event: Event) => {
    setEventForm({
      event_id: event.id,
      name: event.name,
      date: toDateString(event.start_datetime),
      official: Boolean(event.is_official),
    });
  };

  const handleEventFieldChange = (field: keyof EventFormData, value: string | boolean) => {
    setEventForm((prev) => {
      const updated = { ...prev, [field]: value };
      if (field !== "event_id") {
        updated.event_id = undefined;
      }
      return updated;
    });
  };

  const handleSend = async () => {
    if (!isEventValid) {
      toast.error(t("fillEventDetails"));
      return;
    }

    const validRecipients = recipients.filter(isCompleteRow);
    if (validRecipients.length === 0) {
      toast.error(t("noValidRecipients"));
      return;
    }

    setIsSubmitting(true);

    const payload: ManualCertificateRequest = {
      language,
      members: validRecipients.map((r) =>
        r.member_id
          ? { member_id: r.member_id }
          : { member: { name: r.name, email: r.email, gender: r.gender } }
      ),
    };

    if (eventForm.event_id) {
      payload.event_id = eventForm.event_id;
    } else {
      payload.event = {
        name: eventForm.name,
        date: eventForm.date,
        official: eventForm.official,
      };
    }

    try {
      const data = await api.certificates.sendManual(payload);
      toast.success(data.message);
      setRecipients([]);
      onSent({ close: true });
    } catch (err) {
      toast.error(errorMessage(err, "An unexpected error occurred"));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (error) {
    return (
      <Alert variant="destructive" className="m-4 w-auto sm:m-6">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t("errorLoadingEvents")}</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <Tabs defaultValue="individual" className="min-h-0 flex-1 gap-0">
      <TabsList className="shrink-0 sm:px-3!">
        <TabsTrigger value="individual" icon={Users}>
          {t("individual")}
        </TabsTrigger>
        <TabsTrigger value="batch" icon={FileSpreadsheet}>
          {t("batchCsv")}
        </TabsTrigger>
      </TabsList>

      {isLoading ? (
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-44 w-full rounded-lg" />
        </div>
      ) : (
        <>
          <TabsContent value="individual" className="flex min-h-0 flex-col">
            <div className="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain p-4 sm:p-6">
              <section aria-labelledby="certificate-event">
                <SectionHead id="certificate-event" as="h3" title={t("event")} />
                <div className="flex flex-col gap-4">
                  <Combobox
                    label={t("event")}
                    options={events.map((event) => ({ value: String(event.id), label: event.name, hint: fmt.eventDays(event) }))}
                    value={eventForm.event_id ? String(eventForm.event_id) : ""}
                    onChange={(id) => {
                      const event = events.find((e) => String(e.id) === id);
                      if (event) handleSelectEvent(event);
                    }}
                    placeholder={t("searchAndSelect")}
                    searchPlaceholder={t("searchEvents")}
                    emptyMessage={t("noEventsFound")}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t("eventName")} htmlFor="certificate-event-name">
                      <Input id="certificate-event-name" value={eventForm.name} dir="auto" onChange={(e) => handleEventFieldChange("name", e.target.value)} />
                    </Field>
                    <Field label={tf("date")}>
                      <DateField years aria-label={tf("date")} value={eventForm.date} onValueChange={(date) => handleEventFieldChange("date", date)} />
                    </Field>
                    <Field label={t("type")}>
                      <Toggle
                        label={t("type")}
                        value={eventForm.official ? "official" : "unofficial"}
                        onValueChange={(v) => handleEventFieldChange("official", v === "official")}
                        options={[
                          { value: "official", label: t("official") },
                          { value: "unofficial", label: t("unofficial") },
                        ]}
                      />
                    </Field>
                    <Field label={t("language")}>
                      <Toggle
                        label={t("language")}
                        value={language}
                        onValueChange={setLanguage}
                        options={[
                          { value: "ar", label: t("arabic") },
                          { value: "en", label: t("english") },
                        ]}
                      />
                    </Field>
                  </div>
                </div>
              </section>

              <RecipientRows value={recipients} onChange={setRecipients} disabled={isSubmitting} />
            </div>
            <SheetFooter>
              <Button loading={isSubmitting} type="button" onClick={handleSend} disabled={validRecipientCount === 0 || !isEventValid}>
                <Send className="rtl:-scale-x-100" />
                {t("send", { count: validRecipientCount })}
              </Button>
            </SheetFooter>
          </TabsContent>

          <TabsContent value="batch" className="flex min-h-0 flex-col">
            <CsvBatchPanel events={events} onSent={onSent} />
          </TabsContent>
        </>
      )}
    </Tabs>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {htmlFor ? <Label htmlFor={htmlFor}>{label}</Label> : <span className="text-[14px] leading-relaxed font-bold">{label}</span>}
      {children}
    </div>
  );
}

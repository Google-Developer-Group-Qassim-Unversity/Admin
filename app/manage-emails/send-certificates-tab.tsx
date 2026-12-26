"use client";

import * as React from "react";
import {
  Users,
  FileSpreadsheet,
  Send,
  Plus,
  X,
  UserPlus,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IconButton } from "@/components/ui/icon-button";

import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Event, Member, CertificateLanguage, ManualCertificateRequest } from "@/lib/api-types";

import type { RecipientRow, EventFormData } from "./types";
import { MemberSearchDialog } from "./member-search-dialog";
import { CsvBatchPanel } from "./csv-batch-panel";
import { FormActions } from "@/components/form-actions";
import { useTranslations } from "next-intl";
import { useFormatters } from "@/lib/format";
import { SectionHead } from "@/components/gdg";
import { Combobox } from "@/components/ui/combobox";

/** "9 Oct 2026", or a range written the way the reader's language writes ranges. */
function formatEventDate(event: Event, fmt: ReturnType<typeof useFormatters>): string {
  return fmt.eventDays(event);
}

function toDateString(datetime: string): string {
  return new Date(datetime).toISOString().split("T")[0];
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
  const tDirect = useTranslations("manageEmails.directEmail");
  const tc = useTranslations("common.actions");
  const api = useApi();

  const [events, setEvents] = React.useState<Event[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [eventForm, setEventForm] = React.useState<EventFormData>({
    name: "",
    date: "",
    official: false,
  });

  const [recipients, setRecipients] = React.useState<RecipientRow[]>([
    { name: "", email: "", gender: "Male" },
  ]);

  const [language, setLanguage] = React.useState<CertificateLanguage>("ar");
  const [memberDialogOpen, setMemberDialogOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const selectedEvent = eventForm.event_id
    ? events.find((e) => e.id === eventForm.event_id)
    : null;

  const validRecipientCount = recipients.filter((r) => r.name.trim() && r.email.trim()).length;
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

  const handleRecipientChange = (index: number, field: keyof RecipientRow, value: string) => {
    setRecipients((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      if (field === "name" || field === "email") {
        updated[index].member_id = undefined;
      }
      return updated;
    });
  };

  const addRecipient = () => {
    setRecipients((prev) => [...prev, { name: "", email: "", gender: "Male" }]);
  };

  const removeRecipient = (index: number) => {
    if (recipients.length > 1) {
      setRecipients((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleMembersPicked = (members: Member[]) => {
    setRecipients((prev) => [
      ...prev,
      ...members.map((m) => ({
        name: m.name,
        email: m.email,
        gender: m.gender as "Male" | "Female",
        member_id: m.id,
      })),
    ]);
    toast.success(t("addedMembers", { count: members.length }));
  };

  const handleSend = async () => {
    if (!isEventValid) {
      toast.error(t("fillEventDetails"));
      return;
    }

    const validRecipients = recipients.filter((r) => r.name.trim() && r.email.trim());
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
      setRecipients([{ name: "", email: "", gender: "Male" }]);
      onSent({ close: true });
    } catch (err) {
      toast.error(errorMessage(err, "An unexpected error occurred"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendButton = (
    <Button
      loading={isSubmitting}
      type="button"
      onClick={handleSend}
      disabled={isSubmitting || validRecipientCount === 0 || !isEventValid}
      variant="default"
      size="lg"
    >
      <Send className="h-4 w-4" />
      {t("sendCertificatesButton", { count: validRecipientCount })}
    </Button>
  );

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-[200px] w-full rounded-xl" />
        <Skeleton className="h-[200px] w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t("errorLoadingEvents")}</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="grid gap-6">
      <Tabs defaultValue="individual" className="w-full">
        <TabsList>
          <TabsTrigger value="individual" icon={Users}>
            {t("individual")}
          </TabsTrigger>
          <TabsTrigger value="batch" icon={FileSpreadsheet}>
            {t("batchCsv")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="individual" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-12">
            <Card className="md:col-span-4">
              <SectionHead as="h3" title={t("event")} />
              <div className="space-y-3">
                <Combobox
                  label={t("event")}
                  options={events.map((event) => ({ value: String(event.id), label: event.name, hint: formatEventDate(event, fmt) }))}
                  value={eventForm.event_id ? String(eventForm.event_id) : ""}
                  onChange={(id) => {
                    const event = events.find((e) => String(e.id) === id);
                    if (event) handleSelectEvent(event);
                  }}
                  placeholder={t("searchAndSelect")}
                  searchPlaceholder={t("searchEvents")}
                  emptyMessage={t("noEventsFound")}
                />

                <div className="space-y-2">
                  <div>
                    <Label className="text-ink-2 text-xs font-bold mb-1 block">
                      {t("eventName")}
                    </Label>
                    <Input
                      value={eventForm.name}
                      dir="auto"
                      onChange={(e) => handleEventFieldChange("name", e.target.value)}
                      placeholder={t("eventNamePlaceholder")}
                     
                    />
                  </div>
                  <div>
                    <Label className="text-ink-2 text-xs font-bold mb-1 block">
                      {tf("date")}
                    </Label>
                    <Input
                      type="date"
                      value={eventForm.date}
                      onChange={(e) => handleEventFieldChange("date", e.target.value)}
                     
                    />
                  </div>
                  <div>
                    <Label className="text-ink-2 text-xs font-bold mb-1 block">
                      {t("type")}
                    </Label>
                    <Select
                      value={eventForm.official ? "official" : "unofficial"}
                      onValueChange={(v) => handleEventFieldChange("official", v === "official")}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="official">{t("official")}</SelectItem>
                        <SelectItem value="unofficial">{t("unofficial")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-ink-2 text-xs font-bold mb-1 block">
                      {t("language")}
                    </Label>
                    <Select
                      value={language}
                      onValueChange={(v) => setLanguage(v as CertificateLanguage)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">{t("english")}</SelectItem>
                        <SelectItem value="ar">{t("arabic")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </Card>

            <Card className="flex flex-col md:col-span-8">
              <SectionHead
                as="h3"
                title={t("recipients")}
                count={validRecipientCount || undefined}
                action={
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMemberDialogOpen(true)}
                    className="gap-1.5"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> {tDirect("pickMembers")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addRecipient}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" /> {t("addRow")}
                  </Button>
                </>
                }
              />
              <div className="flex-1">
                <div className="space-y-3 pt-2 md:max-h-[400px] md:overflow-y-auto md:pe-2">
                  {recipients.map((recipient, index) => (
                    <div
                      key={index}
                      className="relative grid grid-cols-1 md:grid-cols-12 gap-3 p-3 rounded-lg bg-surface-2 ring-1 ring-line"
                    >
                      {recipients.length > 1 && (
                        <IconButton
                          label={tc("remove")}
                          onClick={() => removeRecipient(index)}
                          size="xs"
                          className="bg-card ring-line hover:text-red-ink absolute -end-2 -top-2 rounded-full ring-1"
                        >
                          <X className="h-3 w-3" />
                        </IconButton>
                      )}
                      <div className="md:col-span-5">
                        <Label className="text-ink-2 text-xs font-bold mb-1 block">
                          {tf("name")}
                        </Label>
                        <Input
                          value={recipient.name}
                          dir="auto"
                          autoComplete="off"
                          onChange={(e) => handleRecipientChange(index, "name", e.target.value)}
                          placeholder={t("fullNamePlaceholder")}
                          className="bg-background"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <Label className="text-ink-2 text-xs font-bold mb-1 block">
                          {tf("email")}
                        </Label>
                        <Input
                          type="email"
                          inputMode="email"
                          autoComplete="off"
                          value={recipient.email}
                          onChange={(e) => handleRecipientChange(index, "email", e.target.value)}
                          placeholder={tDirect("emailPlaceholder")}
                          className="bg-background"
                        />
                      </div>
                      <div className="md:col-span-3">
                        <Label className="text-ink-2 text-xs font-bold mb-1 block">
                          {tf("gender")}
                        </Label>
                        <Select
                          value={recipient.gender}
                          onValueChange={(v) =>
                            handleRecipientChange(index, "gender", v as "Male" | "Female")
                          }
                        >
                          <SelectTrigger className="bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Male">{tf("male")}</SelectItem>
                            <SelectItem value="Female">{tf("female")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="hidden justify-end pt-5 md:flex">{sendButton}</div>
            </Card>
          </div>

          {/* Phone: the send button sticks to the foot of the sheet instead of
              sitting at the foot of the recipients card. */}
          <FormActions className="bottom-0 md:hidden">{sendButton}</FormActions>
        </TabsContent>

        <TabsContent value="batch" className="mt-4">
          <CsvBatchPanel events={events} onSent={onSent} />
        </TabsContent>
      </Tabs>

      <MemberSearchDialog
        open={memberDialogOpen}
        onOpenChange={setMemberDialogOpen}
        onConfirm={handleMembersPicked}
      />
    </div>
  );
}

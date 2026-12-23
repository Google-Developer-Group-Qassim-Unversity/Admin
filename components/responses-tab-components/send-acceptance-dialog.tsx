"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ChevronDown, ChevronUp, Mail, RotateCcw } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useTranslations } from "next-intl";
import {
  buildAcceptanceMeetingRow,
  clearAcceptanceDraft,
  defaultAcceptanceSubject,
  loadAcceptanceDraft,
  resolveAcceptanceDraft,
  saveAcceptanceDraft,
  toEventSnapshot,
  type AcceptanceEventSnapshot,
} from "@/lib/acceptance-draft-storage";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.793.372-.273.298-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.226 1.36.194 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.505 0 .16 5.335.157 11.877c0 2.09.547 4.133 1.588 5.927L.057 24l6.305-1.654a11.88 11.88 0 005.684 1.448h.005c6.544 0 11.89-5.335 11.893-11.878a11.787 11.787 0 00-3.48-8.383z"/>
    </svg>
  );
}

interface Recipient {
  name: string;
  email: string;
}

interface EventData {
  id?: number;
  name: string;
  start_datetime: string;
  end_datetime: string;
  location: string;
  meeting_url?: string | null;
}

interface SendAcceptanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipients: Recipient[];
  onSubmit: (subject: string, htmlContent: string) => Promise<void>;
  onTestSubmit?: (subject: string, htmlContent: string, emails: string[]) => Promise<void>;
  isLoading?: boolean;
  isTestLoading?: boolean;
  event?: EventData;
}

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ARABIC_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function parseDatetime(datetime: string): Date {
  return new Date(datetime.replace(' ', 'T'));
}

function getArabicDayNames(start: Date, end: Date): string {
  const startDay = start.getDay();
  const endDay = end.getDay();
  if (startDay === endDay) {
    return ARABIC_DAYS[startDay];
  }
  return `${ARABIC_DAYS[startDay]} - ${ARABIC_DAYS[endDay]}`;
}

function formatArabicDate(start: Date, end: Date): string {
  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = start.getMonth();
  const endMonth = end.getMonth();
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startMonth === endMonth && startYear === endYear) {
    if (startDay === endDay) {
      return `${startDay} ${ARABIC_MONTHS[startMonth]} ${startYear}`;
    }
    return `${startDay} - ${endDay} ${ARABIC_MONTHS[startMonth]} ${startYear}`;
  }
  
  return `${startDay} ${ARABIC_MONTHS[startMonth]} ${startYear} - ${endDay} ${ARABIC_MONTHS[endMonth]} ${endYear}`;
}

function formatArabicTime(start: Date, end: Date): string {
  const formatTime = (date: Date): string => {
    let hours = date.getHours();
    const minutes = date.getMinutes();
    let period: string;
    
    if (hours === 12) {
      period = 'ظهراً';
    } else if (hours === 0 || hours === 24) {
      hours = 12;
      period = 'صباحاً';
    } else if (hours < 12) {
      period = 'صباحاً';
    } else if (hours === 12) {
      period = 'ظهراً';
    } else if (hours >= 18) {
      hours -= 12;
      period = 'مساءً';
    } else {
      hours -= 12;
      period = 'مساءً';
    }
    
    if (hours === 0) hours = 12;
    
    if (minutes > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')} ${period}`;
    }
    return `${hours} ${period}`;
  };
  
  return `${formatTime(start)} حتى ${formatTime(end)}`;
}

function extractTemplateParts(html: string): { styleContent: string; bodyContent: string } {
  const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
  const styleContent = styleMatch ? styleMatch[1] : '';
  
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const bodyContent = bodyMatch ? bodyMatch[1] : html;
  
  return { styleContent, bodyContent };
}

function buildEmailHtml(styleContent: string, bodyContent: string): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>${styleContent}</style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: Roboto, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Arial, 'Noto Sans Arabic', sans-serif; color: #111827;" dir="rtl">
${bodyContent}
</body>
</html>`;
}

function replacePlaceholders(html: string, event: EventData): string {
  const start = parseDatetime(event.start_datetime);
  const end = parseDatetime(event.end_datetime);
  
  const replacements: Record<string, string> = {
    eventName: event.name,
    days: getArabicDayNames(start, end),
    date: formatArabicDate(start, end),
    time: formatArabicTime(start, end),
    location: event.location,
    meetingRow: buildAcceptanceMeetingRow(event.meeting_url),
  };
  
  let result = html;
  for (const [key, value] of Object.entries(replacements)) {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'gi');
    result = result.replace(regex, value);
  }
  
  return result;
}

function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script").forEach((el) => el.remove());
  doc
    .querySelectorAll("[onclick], [onerror], [onload], [onmouseover]")
    .forEach((el) => {
      el.removeAttribute("onclick");
      el.removeAttribute("onerror");
      el.removeAttribute("onload");
      el.removeAttribute("onmouseover");
    });
  return doc.documentElement.outerHTML;
}

function sanitizeBodyHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.body.querySelectorAll("script").forEach((el) => el.remove());
  doc.body
    .querySelectorAll("[onclick], [onerror], [onload], [onmouseover]")
    .forEach((el) => {
      el.removeAttribute("onclick");
      el.removeAttribute("onerror");
      el.removeAttribute("onload");
      el.removeAttribute("onmouseover");
    });
  return doc.body.innerHTML;
}

export function SendAcceptanceDialog({
  open,
  onOpenChange,
  recipients,
  onSubmit,
  onTestSubmit,
  isLoading = false,
  isTestLoading = false,
  event,
}: SendAcceptanceDialogProps) {
  const t = useTranslations("responses.sendAcceptanceDialog");
  const ts = useTranslations("sendCustomEmail");
  const td = useTranslations("manageEmails.directEmail");
  const tb = useTranslations("manageEmails.blast");
  const tbf = useTranslations("attendance.backfill");
  const tc = useTranslations("common.actions");
  const [subject, setSubject] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [templateBody, setTemplateBody] = useState("");
  const [templateStyles, setTemplateStyles] = useState("");
  const [templateLoaded, setTemplateLoaded] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [bodyRefreshedNotice, setBodyRefreshedNotice] = useState(false);
  const [recipientsOpen, setRecipientsOpen] = useState(false);
  const [testSectionOpen, setTestSectionOpen] = useState(false);
  const [testEmails, setTestEmails] = useState("");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const [iframeKey, setIframeKey] = useState(0);
  const prevEventIdRef = useRef<number | undefined>(undefined);
  const prevEventSnapshotKeyRef = useRef("");
  const eventRef = useRef(event);
  eventRef.current = event;
  const eventSnapshotRef = useRef<AcceptanceEventSnapshot | undefined>(undefined);
  const subjectRef = useRef("");
  const customSubjectRef = useRef(false);
  const whatsappUrlRef = useRef("");
  const latestBodyRef = useRef<string | undefined>(undefined);
  const defaultBodyRef = useRef("");
  const templateLoadedRef = useRef(false);
  const iframeReadyRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const iframeCleanupRef = useRef<(() => void) | null>(null);
  const eventId = event?.id;
  const eventSnapshotKey = event
    ? JSON.stringify(toEventSnapshot(event))
    : "";

  const persistDraft = useCallback(
    (overrides?: {
      subject?: string;
      customSubject?: boolean;
      whatsappUrl?: string;
      bodyHtml?: string | undefined;
    }) => {
      if (eventId == null) return;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const nextCustomSubject = overrides?.customSubject ?? customSubjectRef.current;
      const nextSubject = overrides?.subject ?? subjectRef.current;
      const nextWhatsapp = overrides?.whatsappUrl ?? whatsappUrlRef.current;
      const nextBody =
        overrides && "bodyHtml" in overrides ? overrides.bodyHtml : latestBodyRef.current;

      if (!nextCustomSubject && !nextWhatsapp && nextBody === undefined) {
        clearAcceptanceDraft(eventId);
        setHasSavedDraft(false);
        return;
      }

      const nextSnapshot = nextBody !== undefined ? eventSnapshotRef.current : undefined;
      saveAcceptanceDraft(eventId, {
        ...(nextCustomSubject ? { subject: nextSubject } : {}),
        whatsappUrl: nextWhatsapp,
        ...(nextBody !== undefined
          ? {
              bodyHtml: nextBody,
              ...(nextSnapshot ? { eventSnapshot: nextSnapshot } : {}),
            }
          : {}),
      });
      setHasSavedDraft(true);
    },
    [eventId],
  );

  const flushIframeDraft = useCallback(() => {
    if (eventId == null) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    // Never read the iframe before the loaded template or restored draft is
    // mounted in it, or closing mid-load will overwrite the saved body with blank HTML.
    if (!iframeReadyRef.current || latestBodyRef.current === undefined) return;
    const liveBody = iframeRef.current?.contentDocument?.body?.innerHTML;
    if (liveBody !== undefined) {
      latestBodyRef.current = liveBody;
    }
    persistDraft({ bodyHtml: latestBodyRef.current });
  }, [eventId, persistDraft]);

  useEffect(() => {
    return () => {
      iframeCleanupRef.current?.();
      iframeCleanupRef.current = null;
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!open) {
      iframeReadyRef.current = false;
      templateLoadedRef.current = false;
      setTemplateLoaded(false);
      return;
    }

    let cancelled = false;
    const currentEvent = eventRef.current;
    const currentSnapshot = toEventSnapshot(currentEvent);

    async function loadTemplate(restoredBody?: string) {
      iframeReadyRef.current = false;
      templateLoadedRef.current = false;
      try {
        const res = await fetch("/acceptance-template.html");
        if (!res.ok) throw new Error(ts("loadTemplateFailed"));
        let html = await res.text();
        if (currentEvent) {
          html = replacePlaceholders(html, currentEvent);
        }
        if (cancelled) return;
        const { styleContent, bodyContent } = extractTemplateParts(html);
        defaultBodyRef.current = bodyContent;
        setTemplateStyles(styleContent);
        setTemplateBody(restoredBody !== undefined ? sanitizeBodyHtml(restoredBody) : bodyContent);
        templateLoadedRef.current = true;
        setTemplateLoaded(true);
        setTemplateError(null);
        setIframeKey((k) => k + 1);
      } catch (err) {
        if (cancelled) return;
        setTemplateError(
          err instanceof Error ? err.message : ts("loadTemplateFailed"),
        );
      }
    }

    const eventChanged = eventId !== prevEventIdRef.current;
    const detailsChanged = eventSnapshotKey !== prevEventSnapshotKeyRef.current;
    prevEventIdRef.current = eventId;
    prevEventSnapshotKeyRef.current = eventSnapshotKey;

    if (!templateLoaded || eventChanged) {
      const saved = loadAcceptanceDraft(eventId);
      const resolved = resolveAcceptanceDraft(saved, currentSnapshot);
      eventSnapshotRef.current = currentSnapshot;
      subjectRef.current = resolved.subject;
      customSubjectRef.current = resolved.customSubject;
      whatsappUrlRef.current = resolved.whatsappUrl;
      latestBodyRef.current = resolved.bodyHtml;
      setSubject(resolved.subject);
      setWhatsappUrl(resolved.whatsappUrl);
      setHasSavedDraft(resolved.hasDraft);
      setBodyRefreshedNotice(resolved.bodyRefreshed);
      if (resolved.bodyRefreshed && eventId != null) {
        if (!resolved.customSubject && !resolved.whatsappUrl) {
          clearAcceptanceDraft(eventId);
        } else {
          saveAcceptanceDraft(eventId, {
            ...(resolved.customSubject ? { subject: resolved.subject } : {}),
            whatsappUrl: resolved.whatsappUrl,
          });
        }
      }
      templateLoadedRef.current = false;
      setTemplateLoaded(false);
      loadTemplate(resolved.bodyHtml);
    } else if (detailsChanged) {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const hadEditedBody = latestBodyRef.current !== undefined;
      const inMemoryDraft = {
        ...(customSubjectRef.current ? { subject: subjectRef.current } : {}),
        whatsappUrl: whatsappUrlRef.current,
        ...(hadEditedBody
          ? { bodyHtml: latestBodyRef.current, eventSnapshot: eventSnapshotRef.current }
          : {}),
      };
      const resolved = resolveAcceptanceDraft(inMemoryDraft, currentSnapshot);
      eventSnapshotRef.current = currentSnapshot;
      subjectRef.current = resolved.subject;
      customSubjectRef.current = resolved.customSubject;
      latestBodyRef.current = resolved.bodyHtml;
      setSubject(resolved.subject);
      setHasSavedDraft(resolved.hasDraft);
      if (resolved.bodyRefreshed) {
        setBodyRefreshedNotice(true);
        if (eventId != null) {
          if (!resolved.customSubject && !resolved.whatsappUrl) {
            clearAcceptanceDraft(eventId);
          } else {
            saveAcceptanceDraft(eventId, {
              ...(resolved.customSubject ? { subject: resolved.subject } : {}),
              whatsappUrl: resolved.whatsappUrl,
            });
          }
        }
      }
      loadTemplate(undefined);
    }

    return () => {
      cancelled = true;
    };
  }, [open, templateLoaded, eventId, eventSnapshotKey, ts]);

  const handleIframeLoad = useCallback(() => {
    iframeCleanupRef.current?.();
    iframeCleanupRef.current = null;
    if (!templateLoadedRef.current) return;
    const body = iframeRef.current?.contentDocument?.body;
    if (!body) return;
    iframeReadyRef.current = true;
    if (eventId == null) return;

    const handleInput = () => {
      latestBodyRef.current = body.innerHTML;
      setBodyRefreshedNotice(false);
      setHasSavedDraft(true);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        persistDraft({ bodyHtml: latestBodyRef.current });
      }, 250);
    };

    body.addEventListener("input", handleInput);
    iframeCleanupRef.current = () => body.removeEventListener("input", handleInput);
  }, [eventId, persistDraft]);

  const handleSubjectChange = (value: string) => {
    const isCustom = value !== defaultAcceptanceSubject(eventRef.current?.name);
    subjectRef.current = value;
    customSubjectRef.current = isCustom;
    setSubject(value);
    persistDraft({ subject: value, customSubject: isCustom });
  };

  const handleWhatsappUrlChange = (value: string) => {
    whatsappUrlRef.current = value;
    setWhatsappUrl(value);
    persistDraft({ whatsappUrl: value });
  };

  const handleResetDraft = () => {
    if (!templateLoadedRef.current) return;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    clearAcceptanceDraft(eventId);
    const defaultSubject = defaultAcceptanceSubject(eventRef.current?.name);
    subjectRef.current = defaultSubject;
    customSubjectRef.current = false;
    whatsappUrlRef.current = "";
    latestBodyRef.current = undefined;
    iframeReadyRef.current = false;
    setSubject(defaultSubject);
    setWhatsappUrl("");
    setHasSavedDraft(false);
    setBodyRefreshedNotice(false);
    setTemplateBody(defaultBodyRef.current);
    setIframeKey((k) => k + 1);
  };

  const handleOpenChange = useCallback(
    (newOpen: boolean) => {
      if (isLoading && !newOpen) return;
      if (!newOpen) {
        flushIframeDraft();
        iframeReadyRef.current = false;
      }
      onOpenChange(newOpen);
    },
    [isLoading, onOpenChange, flushIframeDraft],
  );

  const handleSubmit = async () => {
    if (!templateLoadedRef.current || !subject.trim()) return;
    if (!iframeRef.current?.contentDocument?.body) return;

    flushIframeDraft();

    let bodyContent = iframeRef.current.contentDocument.body.innerHTML;
    if (whatsappUrl.trim()) {
      bodyContent = bodyContent.replace(/\{\{whatsappUrl\}\}/gi, whatsappUrl.trim());
    }
    
    const emailHtml = buildEmailHtml(templateStyles, bodyContent);
    const cleanHtml = sanitizeHtml(emailHtml);

    await onSubmit(subject.trim(), cleanHtml);
  };

  const handleTestSubmit = async () => {
    if (!templateLoadedRef.current || !subject.trim() || !onTestSubmit) return;
    if (!iframeRef.current?.contentDocument?.body) return;

    const emailList = testEmails
      .split(",")
      .map((email) => email.trim())
      .filter((email) => email.length > 0);

    if (emailList.length === 0) return;

    flushIframeDraft();

    let bodyContent = iframeRef.current.contentDocument.body.innerHTML;
    if (whatsappUrl.trim()) {
      bodyContent = bodyContent.replace(/\{\{whatsappUrl\}\}/gi, whatsappUrl.trim());
    }
    
    const emailHtml = buildEmailHtml(templateStyles, bodyContent);
    const cleanHtml = sanitizeHtml(emailHtml);

    await onTestSubmit(subject.trim(), cleanHtml, emailList);
  };

  const recipientCount = recipients.length;
  const isSubmitDisabled = !templateLoaded || Boolean(templateError) || !subject.trim() || isLoading;
  const hasNoRecipients = recipientCount === 0;
  const emailList = testEmails
    .split(",")
    .map((email) => email.trim())
    .filter((email) => email.length > 0);
  const isTestDisabled =
    !templateLoaded || Boolean(templateError) || !subject.trim() || isTestLoading || emailList.length === 0;

return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        onCloseAutoFocus={() => {
          if (open) return;
          iframeCleanupRef.current?.();
          iframeCleanupRef.current = null;
          iframeReadyRef.current = false;
          templateLoadedRef.current = false;
          setTemplateBody("");
          setTemplateStyles("");
          setTemplateLoaded(false);
          setBodyRefreshedNotice(false);
          setRecipientsOpen(false);
          setTestSectionOpen(false);
          setTestEmails("");
          setDialogKey((prev) => prev + 1);
        }}
        key={dialogKey}
        className="flex flex-col sm:max-w-5xl lg:max-h-[90vh] lg:overflow-hidden"
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {hasNoRecipients ? (
              <span className="text-destructive">
                {t("noRecipientsWarning")}
              </span>
            ) : (
              t("descriptionWithCount", { count: recipientCount })
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6 lg:min-h-0 lg:flex-1 lg:flex-row">
          <div className="w-full shrink-0 lg:w-auto">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{td("emailContent")}</Label>
                {hasSavedDraft && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 px-2 text-xs text-ink-2"
                    onClick={handleResetDraft}
                    disabled={!templateLoaded || isLoading || isTestLoading}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("resetDraft")}
                  </Button>
                )}
              </div>
              {templateError ? (
                <div className="p-4 border rounded-lg bg-destructive/10 text-destructive">
                  {templateError}
                </div>
              ) : (
                <iframe
                  key={iframeKey}
                  ref={iframeRef}
                  onLoad={handleIframeLoad}
                  srcDoc={`
                    <!DOCTYPE html>
                    <html dir="rtl" lang="ar">
                    <head>
                      <meta charset="UTF-8">
                      <link rel="preload" as="image" href="https://gdg-q.com/gdg.png" />
                      <style>${templateStyles}</style>
                      <style>
                        body { padding: 10px; min-height: 100%; direction: rtl; margin: 0; background-color: #f1f5f9; }
                      </style>
                    </head>
                    <body contenteditable="true" style="background-color:#f1f5f9;margin:0">${templateBody}</body>
                    </html>`
                  }
                  className="h-[28rem] w-full rounded-lg border lg:h-[667px] lg:w-[375px]"
                />
              )}
              {bodyRefreshedNotice && (
                <p role="status" className="text-xs text-amber-700 dark:text-amber-400">
                  {t("bodyRefreshedNotice")}
                </p>
              )}
              {hasSavedDraft && (
                <p className="text-xs text-ink-2">{t("draftSaved")}</p>
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col space-y-4 lg:overflow-y-auto">
            <div className="space-y-2">
              <Label htmlFor="subject">{td("subject")}</Label>
              <Input
                id="subject"
                placeholder={td("subjectPlaceholder")}
                value={subject}
                onChange={(e) => handleSubjectChange(e.target.value)}
                disabled={isLoading || isTestLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="whatsappUrl">{t("whatsappLabel")}</Label>
              <div className="relative">
                <div className="absolute start-3 top-1/2 -translate-y-1/2 text-green-ink">
                  <WhatsAppIcon className="h-5 w-5" />
                </div>
                <Input
                  id="whatsappUrl"
                  placeholder={t("whatsappPlaceholder")}
                  value={whatsappUrl}
                  onChange={(e) => handleWhatsappUrlChange(e.target.value)}
                  disabled={isLoading || isTestLoading}
                  className="ps-10"
                />
              </div>
            </div>

            <Collapsible open={recipientsOpen} onOpenChange={setRecipientsOpen}>
              <CollapsibleTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-between"
                >
                  <span>{ts("recipients", { count: recipientCount })}</span>
                  {recipientsOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2">
                <div className="rounded-lg border max-h-48 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-2/60 sticky top-0">
                      <tr>
                        <th className="text-start py-2 px-3 font-medium">{tbf("columnName")}</th>
                        <th className="text-start py-2 px-3 font-medium">{tbf("columnEmail")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recipients.map((recipient, index) => (
                        <tr key={index} className="border-t">
                          <td className="py-2 px-3" dir="auto">{recipient.name}</td>
                          <td className="py-2 px-3 text-ink-2 break-all">
                            <bdi>{recipient.email}</bdi>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleContent>
            </Collapsible>

            {onTestSubmit && (
              <Collapsible open={testSectionOpen} onOpenChange={setTestSectionOpen}>
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-between"
                  >
                    <span>{tb("testMode")}</span>
                    {testSectionOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3 space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="testEmails">{tb("testEmailAddresses")}</Label>
                    <Textarea
                      id="testEmails"
                      placeholder={tb("testEmailsPlaceholder")}
                      value={testEmails}
                      onChange={(e) => setTestEmails(e.target.value)}
                      disabled={isTestLoading}
                      rows={3}
                      className="resize-none"
                    />
                    <p className="text-xs text-ink-2">
                      {t("testHint")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleTestSubmit}
                    disabled={isTestDisabled}
                    className="w-full"
                  >
                    {isTestLoading ? (
                      <>
                        <Loader2 className="animate-spin" />
                        {tb("sendingTest")}
                      </>
                    ) : (
                      <>
                        <Mail />
                        {t("sendTestCount", { count: emailList.length })}
                      </>
                    )}
                  </Button>
                </CollapsibleContent>
              </Collapsible>
            )}

            <div className="mt-auto flex flex-col-reverse gap-2 border-t pt-4 *:max-sm:w-full sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={isLoading || isTestLoading}
              >
                {tc("cancel")}
              </Button>
              <Button onClick={handleSubmit} disabled={isSubmitDisabled || hasNoRecipients}>
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    {ts("sending")}
                  </>
                ) : hasNoRecipients ? (
                  t("noRecipientsButton")
                ) : (
                  t("sendToCount", { count: recipientCount })
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

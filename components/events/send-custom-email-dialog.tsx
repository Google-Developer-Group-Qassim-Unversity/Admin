"use client";

import { ByPointer } from "@/components/by-pointer";
import * as React from "react";
import { toast } from "sonner";
import {
    ChevronDown,
  ChevronUp,
  Mail,
  X,
  Upload,
  Send,
} from "lucide-react";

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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  FileUpload,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadItemMetadata,
  FileUploadItemPreview,
  FileUploadList,
} from "@/components/ui/file-upload";

import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { ManualCertificateMember, EmailAttachmentInfo } from "@/lib/api-types";
import { useSendCustomEmail, useSendCustomEmailTest } from "@/hooks/use-custom-email";
import { RecipientRows, isCompleteRow } from "@/components/recipient-rows";
import type { RecipientRow } from "@/app/manage-emails/types";
import { editorDocument, emailDocument, splitTemplate } from "@/lib/event-email-template";
import { useTranslations } from "next-intl";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";

const MAX_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_ATTACHMENT_SIZE = 15 * 1024 * 1024;
const MAX_ATTACHMENT_FILES = 5;

function toMembersPayload(rows: RecipientRow[]): ManualCertificateMember[] {
  return rows
    .filter(isCompleteRow)
    .map((r) =>
      r.member_id
        ? { member_id: r.member_id }
        : { member: { name: r.name, email: r.email, gender: r.gender } }
    );
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

interface AttachmentEntry {
  file: File;
  status: "uploading" | "done" | "error";
  info?: EmailAttachmentInfo;
}

interface SendCustomEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: number;
  /** The event's eligible/not-yet-sent members. Read-only here — use Test Mode to send to anyone else. */
  recipients: RecipientRow[];
  /** Called with the queued job right before the dialog closes, so the caller can track its progress. */
  onSent?: (jobId: number | null | undefined, total: number) => void;
}

export function SendCustomEmailDialog({
  open,
  onOpenChange,
  eventId,
  recipients,
  onSent,
}: SendCustomEmailDialogProps) {
  const api = useApi();
  const t = useTranslations("sendCustomEmail");
  const td = useTranslations("manageEmails.directEmail");
  const tc = useTranslations("common.actions");
  const [subject, setSubject] = React.useState("");
  const [testRecipients, setTestRecipients] = React.useState<RecipientRow[]>([]);
  const [attachmentEntries, setAttachmentEntries] = React.useState<AttachmentEntry[]>([]);
  const [testSectionOpen, setTestSectionOpen] = React.useState(false);
  const [dialogKey, setDialogKey] = React.useState(0);
  const [templateBody, setTemplateBody] = React.useState("");
  const [templateStyles, setTemplateStyles] = React.useState("");
  const [templateLoaded, setTemplateLoaded] = React.useState(false);
  const [templateError, setTemplateError] = React.useState<string | null>(null);
  const iframeRef = React.useRef<HTMLIFrameElement>(null);

  const sendMutation = useSendCustomEmail();
  const testMutation = useSendCustomEmailTest();

  const isBusy = sendMutation.isPending || testMutation.isPending;

  React.useEffect(() => {
    if (open) {
      setSubject("شهادة حضور [Event Name]");
    }
  }, [open]);

  React.useEffect(() => {
    async function loadTemplate() {
      try {
        const res = await fetch("/custom-email-template.html");
        if (!res.ok) throw new Error(t("loadTemplateFailed"));
        const html = await res.text();
        const parts = splitTemplate(html);
        setTemplateStyles(parts.styles);
        setTemplateBody(parts.body);
        setTemplateLoaded(true);
        setTemplateError(null);
      } catch (err) {
        setTemplateError(err instanceof Error ? err.message : t("loadTemplateFailed"));
      }
    }

    if (open && !templateLoaded) {
      loadTemplate();
    }
  }, [open, templateLoaded, t]);

  const handleOpenChange = (newOpen: boolean) => {
    if (isBusy && !newOpen) return;

    onOpenChange(newOpen);
  };

  const handleFilesAccepted = async (newFiles: File[]) => {
    setAttachmentEntries((prev) => [
      ...prev,
      ...newFiles.map((file) => ({ file, status: "uploading" as const })),
    ]);

    for (const file of newFiles) {
      try {
        const info = await api.emails.uploadAttachment(file);
        setAttachmentEntries((prev) =>
          prev.map((entry) =>
            entry.file === file ? { ...entry, status: "done" as const, info } : entry
          )
        );
      } catch (err) {
        setAttachmentEntries((prev) =>
          prev.map((entry) =>
            entry.file === file ? { ...entry, status: "error" as const } : entry
          )
        );
        toast.error(t("uploadFailed", { file: file.name, error: errorMessage(err, "Upload failed") }));
      }
    }
  };

  const handleRemoveFile = (file: File) => {
    setAttachmentEntries((prev) => prev.filter((entry) => entry.file !== file));
  };

  const files = attachmentEntries.map((entry) => entry.file);
  const readyAttachments = attachmentEntries
    .filter((entry): entry is AttachmentEntry & { info: EmailAttachmentInfo } => entry.status === "done" && !!entry.info)
    .map((entry) => entry.info);
  const isUploadingAttachments = attachmentEntries.some((entry) => entry.status === "uploading");
  const totalAttachmentSize = readyAttachments.reduce((sum, a) => sum + (a.size ?? 0), 0);
  const attachmentSizeExceeded = totalAttachmentSize > MAX_TOTAL_ATTACHMENT_SIZE;

  const validRecipients = recipients.filter(isCompleteRow);
  const validTestRecipients = testRecipients.filter(isCompleteRow);

  const isSubmitDisabled =
    !subject.trim() ||
    isBusy ||
    validRecipients.length === 0 ||
    isUploadingAttachments ||
    attachmentSizeExceeded;

  const isTestDisabled =
    !subject.trim() ||
    isBusy ||
    validTestRecipients.length === 0 ||
    isUploadingAttachments ||
    attachmentSizeExceeded;

  const handleSubmit = async () => {
    if (!iframeRef.current?.contentDocument?.body) return;
    const htmlContent = emailDocument({ styles: templateStyles, body: iframeRef.current.contentDocument.body.innerHTML });

    try {
      const data = await sendMutation.mutateAsync({
        eventId,
        payload: {
          subject: subject.trim(),
          html_content: htmlContent,
          members: toMembersPayload(recipients),
          attachments: readyAttachments,
          language: "ar",
        },
      });
      toast.success(data.message);
      onSent?.(data.job_id, data.recipient_count);
      handleOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("sendFailed"));
    }
  };

  const handleTestSubmit = async () => {
    if (!iframeRef.current?.contentDocument?.body) return;
    const htmlContent = emailDocument({ styles: templateStyles, body: iframeRef.current.contentDocument.body.innerHTML });

    try {
      const data = await testMutation.mutateAsync({
        eventId,
        payload: {
          subject: subject.trim(),
          html_content: htmlContent,
          test_recipients: toMembersPayload(testRecipients),
          attachments: readyAttachments,
          language: "ar",
        },
      });
      toast.success(t("testSent", { count: data.sent_count }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("testFailed"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent key={dialogKey} className="flex flex-col sm:max-w-5xl lg:max-h-[90vh] lg:overflow-hidden"
        onCloseAutoFocus={() => {
          if (open) return;
          setSubject("");
          setTestRecipients([]);
          setAttachmentEntries([]);
          setTestSectionOpen(false);
          setTemplateLoaded(false);
          setTemplateBody("");
          setTemplateStyles("");
          setDialogKey((k) => k + 1);
        }}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t.rich("description", {
              code: (chunks) => <code className="text-xs">{chunks}</code>,
            })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-6 lg:min-h-0 lg:flex-1 lg:flex-row">
          <div className="w-full shrink-0 lg:w-auto">
            <div className="space-y-2">
              <Label>{t("emailBody")}</Label>
              {templateError ? (
                <div className="p-4 border rounded-lg bg-destructive/10 text-destructive">{templateError}</div>
              ) : (
                <iframe
                  ref={iframeRef}
                  srcDoc={editorDocument({ styles: templateStyles, body: templateBody })}
                  className="h-[28rem] w-full rounded-lg border lg:h-[667px] lg:w-[375px]"
                />
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col space-y-4 lg:overflow-y-auto">
          <div className="space-y-2">
            <Label htmlFor="custom-email-subject">{td("subject")}</Label>
            <Input
              id="custom-email-subject"
              placeholder={td("subjectPlaceholder")}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={isBusy}
            />
          </div>

          <div className="space-y-2">
            <Label>{t("recipients", { count: recipients.length })}</Label>
            <div className="rounded-lg border max-h-48 overflow-y-auto divide-y">
              {recipients.length === 0 ? (
                <div className="p-4 text-sm text-ink-2 text-center">{t("noEligibleRecipients")}</div>
              ) : (
                recipients.map((r, index) => (
                  <div key={r.member_id ?? index} className="flex items-center gap-3 px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate" dir="auto">{r.name}</p>
                      <p className="text-xs text-ink-2 cut-name truncate"><bdi>{r.email}</bdi></p>
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="text-xs text-ink-2">
              {t("recipientsHint")}
            </p>
          </div>

          <div className="space-y-2">
            <Label>{t("extraAttachments")}</Label>
            <p className="text-xs text-ink-2">
              {t("extraAttachmentsHint")}
            </p>
            <FileUpload
              multiple
              maxFiles={MAX_ATTACHMENT_FILES}
              maxSize={MAX_ATTACHMENT_FILE_SIZE}
              accept="image/*,application/pdf"
              value={files}
              onAccept={handleFilesAccepted}
              onFileReject={(_file, message) => toast.error(message)}
              disabled={isBusy}
            >
              <FileUploadDropzone className="min-h-20 flex-col">
                <Upload className="h-6 w-6 text-ink-2" />
                <p className="mt-1 text-xs text-ink-2">
                  <ByPointer mouse={td("dropzoneHint")} touch={td("dropzoneHintTouch")} />
                </p>
                <p className="text-xs text-ink-2">
                  {td("dropzoneLimits", { max: MAX_ATTACHMENT_FILES, size: formatSize(MAX_ATTACHMENT_FILE_SIZE) })}
                </p>
              </FileUploadDropzone>
              <FileUploadList>
                {attachmentEntries.map((entry) => (
                  <FileUploadItem key={`${entry.file.name}-${entry.file.lastModified}`} value={entry.file}>
                    <FileUploadItemPreview />
                    <FileUploadItemMetadata />
                    {entry.status === "uploading" && <Spinner />}
                    <FileUploadItemDelete asChild>
                      <IconButton size="sm" label={tc("remove")} onClick={() => handleRemoveFile(entry.file)}>
                        <X />
                      </IconButton>
                    </FileUploadItemDelete>
                  </FileUploadItem>
                ))}
              </FileUploadList>
            </FileUpload>
            {attachmentSizeExceeded && (
              <p className="text-xs text-destructive">
                {t("sizeExceeded", { total: formatSize(totalAttachmentSize), limit: formatSize(MAX_TOTAL_ATTACHMENT_SIZE) })}
              </p>
            )}
          </div>

          <Collapsible open={testSectionOpen} onOpenChange={setTestSectionOpen}>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="w-full justify-between">
                <span>{t("testMode")}</span>
                {testSectionOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-3 space-y-3">
              <p className="text-xs text-ink-2">
                {t("testModeHint")}
              </p>
              <RecipientRows value={testRecipients} onChange={setTestRecipients} disabled={isBusy} />
              <Button
                loading={testMutation.isPending}
                type="button"
                variant="secondary"
                onClick={handleTestSubmit}
                disabled={isTestDisabled}
                className="w-full"
              >
                {testMutation.isPending ? t("sendingTest") : (
                  <>
                    <Mail />
                    {t("sendTest", { count: validTestRecipients.length })}
                  </>
                )}
              </Button>
            </CollapsibleContent>
          </Collapsible>

          <div className="flex flex-col-reverse gap-2 border-t pt-2 *:max-sm:w-full sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={isBusy}>
              {tc("cancel")}
            </Button>
            <Button loading={sendMutation.isPending} onClick={handleSubmit} disabled={isSubmitDisabled}>
              {sendMutation.isPending ? t("sending") : (
                <>
                  <Send />
                  {t("send", { count: validRecipients.length })}
                </>
              )}
            </Button>
          </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

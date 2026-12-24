"use client";

import { ByPointer } from "@/components/by-pointer";
import * as React from "react";
import { useTranslations } from "next-intl";
import { FileText, Image as ImageIcon, Loader2, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";

import { Pills } from "@/components/pills";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useUploadEventMedia } from "@/hooks/use-event";
import {
  PHOTO_ACCEPT,
  REPORT_ACCEPT,
  validateEventMediaFile,
  type EventMediaKind,
} from "@/lib/event-media";
import { cn, formatBytes } from "@/lib/utils";

interface EventMediaDropzoneProps {
  eventId: number;
}

interface StagedMediaFile {
  id: string;
  file: File;
  label: string;
}

export function EventMediaDropzone({ eventId }: EventMediaDropzoneProps) {
  const t = useTranslations("eventContent");
  const uploadMedia = useUploadEventMedia(eventId);

  const [kind, setKind] = React.useState<EventMediaKind>("report");
  const [stagedFiles, setStagedFiles] = React.useState<StagedMediaFile[]>([]);
  const [published, setPublished] = React.useState(false);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [isUploading, setIsUploading] = React.useState(false);

  const [isDropzoneDragging, setIsDropzoneDragging] = React.useState(false);
  const [isModalDragging, setIsModalDragging] = React.useState(false);

  const dropzoneDragCounter = React.useRef(0);
  const modalDragCounter = React.useRef(0);
  const mainFileInputRef = React.useRef<HTMLInputElement>(null);
  const addMoreInputRef = React.useRef<HTMLInputElement>(null);

  const accept = kind === "report" ? REPORT_ACCEPT : PHOTO_ACCEPT;
  const KindIcon = kind === "report" ? FileText : ImageIcon;

  React.useEffect(() => {
    const swallow = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", swallow);
    window.addEventListener("drop", swallow);
    return () => {
      window.removeEventListener("dragover", swallow);
      window.removeEventListener("drop", swallow);
    };
  }, []);

  const processIncomingFiles = (incoming: File[], openModalAfter = true) => {
    const validFiles: File[] = [];
    for (const file of incoming) {
      const check = validateEventMediaFile(file, kind);
      if (check.valid) {
        validFiles.push(file);
      } else if (check.reason === "too_large") {
        toast.error(t("uploadFailed", { name: file.name }), {
          description: t(kind === "report" ? "mediaReportSizeLimit" : "mediaPhotoSizeLimit"),
        });
      } else {
        toast.error(t("uploadFailed", { name: file.name }), {
          description: t(kind === "report" ? "mediaReportUnsupportedType" : "mediaPhotoUnsupportedType"),
        });
      }
    }

    if (validFiles.length === 0) return;

    setStagedFiles((prev) => {
      const existing = new Set(prev.map((item) => item.id));
      const added: StagedMediaFile[] = [];
      for (const file of validFiles) {
        const id = `${file.name}-${file.size}-${file.lastModified}`;
        if (!existing.has(id)) {
          existing.add(id);
          added.push({ id, file, label: "" });
        }
      }
      return [...prev, ...added];
    });

    if (openModalAfter) {
      setConfirmOpen(true);
    }
  };

  const handleKindChange = (nextKind: EventMediaKind) => {
    if (isUploading || nextKind === kind) return;
    setKind(nextKind);
    setStagedFiles([]);
  };

  const handleDropzoneDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dropzoneDragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDropzoneDragging(true);
    }
  };

  const handleDropzoneDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dropzoneDragCounter.current -= 1;
    if (dropzoneDragCounter.current <= 0) {
      dropzoneDragCounter.current = 0;
      setIsDropzoneDragging(false);
    }
  };

  const handleDropzoneDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleDropzoneDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dropzoneDragCounter.current = 0;
    setIsDropzoneDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processIncomingFiles(Array.from(e.dataTransfer.files), true);
    }
  };

  const handleMainFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processIncomingFiles(Array.from(e.target.files), true);
    }
    if (e.target) e.target.value = "";
  };

  const handleModalDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    modalDragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsModalDragging(true);
    }
  };

  const handleModalDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    modalDragCounter.current -= 1;
    if (modalDragCounter.current <= 0) {
      modalDragCounter.current = 0;
      setIsModalDragging(false);
    }
  };

  const handleModalDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleModalDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    modalDragCounter.current = 0;
    setIsModalDragging(false);
    if (isUploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processIncomingFiles(Array.from(e.dataTransfer.files), false);
    }
  };

  const handleAddMoreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processIncomingFiles(Array.from(e.target.files), false);
    }
    if (e.target) e.target.value = "";
  };

  const handleRemoveStaged = (index: number) => {
    const updated = stagedFiles.filter((_, idx) => idx !== index);
    setStagedFiles(updated);
    if (updated.length === 0) {
      setConfirmOpen(false);
    }
  };

  const handleLabelChange = (index: number, value: string) => {
    setStagedFiles((prev) => prev.map((item, idx) => (idx === index ? { ...item, label: value } : item)));
  };

  const handleDialogChange = (open: boolean) => {
    if (!open && !isUploading) {
      setConfirmOpen(false);
    }
  };

  const handleConfirmUpload = async () => {
    if (stagedFiles.length === 0 || isUploading) return;
    setIsUploading(true);

    const successfulIds = new Set<string>();
    try {
      for (const item of stagedFiles) {
        try {
          await uploadMedia.mutateAsync({
            file: item.file,
            kind,
            label: item.label.trim() || undefined,
            published,
          });
          successfulIds.add(item.id);
          toast.success(t("mediaUploadSuccess", { name: item.label.trim() || item.file.name }));
        } catch (err: unknown) {
          const error = err instanceof Error ? err : new Error(String(err));
          toast.error(t("uploadFailed", { name: item.file.name }), {
            description: error.message,
          });
        }
      }
    } finally {
      setIsUploading(false);
      modalDragCounter.current = 0;
      setIsModalDragging(false);

      if (successfulIds.size === stagedFiles.length) {
        setConfirmOpen(false);
      } else {
        setStagedFiles((prev) => prev.filter((item) => !successfulIds.has(item.id)));
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Pills<EventMediaKind>
          value={kind}
          onChange={handleKindChange}
          label={t("mediaKindSwitchAria")}
          items={[
            { value: "report", label: t("kindReport") },
            { value: "photo", label: t("kindPhoto") },
          ]}
        />
      </div>

      <input
        ref={mainFileInputRef}
        type="file"
        multiple
        accept={accept}
        className="hidden"
        onChange={handleMainFileChange}
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => mainFileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            mainFileInputRef.current?.click();
          }
        }}
        onDragEnter={handleDropzoneDragEnter}
        onDragLeave={handleDropzoneDragLeave}
        onDragOver={handleDropzoneDragOver}
        onDrop={handleDropzoneDrop}
        className={cn(
          "flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center outline-none transition-all select-none focus-visible:ring-2 focus-visible:ring-primary",
          isDropzoneDragging
            ? "border-primary bg-primary/10 ring-2 ring-primary/30"
            : "border-line hover:border-primary/50 hover:bg-surface-2/60",
        )}
      >
        <Upload
          className={cn(
            "mb-2 size-7 transition-transform",
            isDropzoneDragging ? "scale-110 text-primary" : "text-ink-2",
          )}
        />
        <p className="text-foreground text-sm font-medium">
          {isDropzoneDragging
            ? t("dropFilesToAdd")
            : kind === "report"
              ? <ByPointer mouse={t("mediaReportDropzoneTitle")} touch={t("mediaReportDropzoneTitleTouch")} />
              : <ByPointer mouse={t("mediaPhotoDropzoneTitle")} touch={t("mediaPhotoDropzoneTitleTouch")} />}
        </p>
        <p className="text-ink-2 mt-0.5 text-xs">
          {t(kind === "report" ? "mediaReportDropzoneHint" : "mediaPhotoDropzoneHint")}
        </p>
      </div>

      <Dialog open={confirmOpen} onOpenChange={handleDialogChange}>
        <DialogContent
          onCloseAutoFocus={() => {
            if (confirmOpen) return;
            setStagedFiles([]);
            setPublished(false);
            modalDragCounter.current = 0;
            setIsModalDragging(false);
          }}
          showCloseButton={!isUploading}
          onEscapeKeyDown={(e) => {
            if (isUploading) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (isUploading) e.preventDefault();
          }}
          className={cn(
            "gap-4 overflow-hidden transition-all sm:max-w-md",
            isModalDragging && "border-primary ring-2 ring-primary",
          )}
          onDragEnter={handleModalDragEnter}
          onDragLeave={handleModalDragLeave}
          onDragOver={handleModalDragOver}
          onDrop={handleModalDrop}
        >
          {isModalDragging && (
            <div className="bg-background border-primary text-primary pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed">
              <div className="bg-primary/10 flex size-12 items-center justify-center rounded-full">
                <Upload className="size-6 animate-bounce" />
              </div>
              <p className="text-sm font-semibold">{t("dropFilesToAdd")}</p>
            </div>
          )}

          <DialogHeader>
            <DialogTitle>
              {t(kind === "report" ? "mediaUploadReportTitle" : "mediaUploadPhotoTitle")}
            </DialogTitle>
            <DialogDescription>{t("mediaUploadDescription")}</DialogDescription>
          </DialogHeader>

          <div className="max-h-64 space-y-2.5 overflow-y-auto py-1 pe-1">
            <p className="text-ink-2 text-xs font-medium">
              {t("filesSelectedCount", { count: stagedFiles.length })}
            </p>

            {stagedFiles.map((item, idx) => (
              <div
                key={item.id}
                className="border-line bg-surface-2/60 flex flex-col gap-2 rounded-lg border p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <div className="bg-background border-line text-ink-2 flex size-8 shrink-0 items-center justify-center rounded-full border">
                      <KindIcon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-foreground truncate font-medium" title={item.file.name}>
                        <bdi>{item.file.name}</bdi>
                      </p>
                      <p className="text-ink-2 mt-0.5 tabular">{formatBytes(item.file.size)}</p>
                    </div>
                  </div>

                  {!isUploading && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-ink-2 hover:text-foreground size-7 shrink-0"
                      onClick={() => handleRemoveStaged(idx)}
                      aria-label={t("remove")}
                    >
                      <X className="size-3.5" />
                    </Button>
                  )}
                </div>

                <Input
                  type="text"
                  dir="auto"
                  value={item.label}
                  onChange={(e) => handleLabelChange(idx, e.target.value)}
                  disabled={isUploading}
                  placeholder={t("mediaLabelOptionalPlaceholder")}
                  aria-label={t("labelAria")}
                  className="bg-background h-8 text-xs"
                />
              </div>
            ))}

            {!isUploading && (
              <div className="pt-1">
                <input
                  ref={addMoreInputRef}
                  type="file"
                  multiple
                  accept={accept}
                  className="hidden"
                  onChange={handleAddMoreChange}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addMoreInputRef.current?.click()}
                  className="text-ink-2 hover:text-foreground h-8 w-full gap-1.5 border-dashed text-xs"
                >
                  <Plus className="size-3.5" />
                  {t("addMoreFiles")}
                </Button>
              </div>
            )}
          </div>

          <div className="border-line bg-surface-2/60 flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5">
            <div className="min-w-0">
              <Label htmlFor="media-upload-published" className="text-sm font-medium">
                {t("mediaPublishOnUpload")}
              </Label>
              <p className="text-ink-2 text-xs">{t("mediaPublishOnUploadHint")}</p>
            </div>
            <Switch
              id="media-upload-published"
              checked={published}
              onCheckedChange={setPublished}
              disabled={isUploading}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogChange(false)}
              disabled={isUploading}
            >
              {t("uploadCancel")}
            </Button>
            <Button
              type="button"
              onClick={handleConfirmUpload}
              disabled={isUploading || stagedFiles.length === 0}
            >
              {isUploading ? (
                <>
                  <Loader2 className="me-2 size-4 animate-spin" />
                  {t("uploadingAction")}
                </>
              ) : (
                <>
                  <Upload className="me-2 size-4" />
                  {t("mediaUploadConfirmAction")}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

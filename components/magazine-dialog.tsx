"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, FileUp, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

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
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { MagazineUpload } from "@/hooks/use-magazine-upload";
import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Magazine, MagazineFile } from "@/lib/api-types";
import { config } from "@/lib/config";
import {
  emptyMagazineForm,
  magazineCoverUrl,
  magazineToForm,
  MAX_MAGAZINE_DESCRIPTION,
  MAX_MAGAZINE_TITLE,
  toCreateMagazinePayload,
  toUpdateMagazinePayload,
  validateMagazineForm,
  type MagazineDirection,
  type MagazineFieldError,
  type MagazineFormValues,
} from "@/lib/magazines";
import { cn } from "@/lib/utils";

export const MAGAZINES_QUERY_KEY = ["magazines", "admin"] as const;

function todayRiyadh(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
}

interface MagazineDialogProps {
  open: boolean;
  onClose: () => void;
  /** The magazine being edited. Null publishes a new one from the uploaded PDF. */
  magazine: Magazine | null;
  upload: MagazineUpload;
  onPickFile: () => void;
}

/** Mount it with a `key` per magazine, so each opening starts from that magazine's own details. */
export function MagazineDialog({ open, onClose, magazine, upload, onPickFile }: MagazineDialogProps) {
  const t = useTranslations("magazinesPage");
  const tc = useTranslations("common.actions");
  const api = useApi();
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<MagazineFormValues>(() =>
    magazine ? magazineToForm(magazine) : emptyMagazineForm(todayRiyadh()),
  );
  const [errors, setErrors] = React.useState<MagazineFieldError[]>([]);

  // A new PDF brings its own pages, so the old choice of cover and direction no longer means anything.
  const uploadName = upload.stage === "idle" ? null : upload.name;
  const attempt = upload.stage === "idle" ? null : upload.attempt;
  const [seenAttempt, setSeenAttempt] = React.useState(attempt);
  if (attempt !== seenAttempt) {
    setSeenAttempt(attempt);
    if (attempt !== null) setForm((previous) => ({ ...previous, cover_page: 1, direction: null }));
  }

  const uploaded = upload.stage === "processing" || upload.stage === "ready" ? upload.file : null;
  const file = uploaded ?? (upload.stage === "idle" ? (magazine?.file ?? null) : null);
  const settled = upload.stage === "ready" || (magazine !== null && upload.stage === "idle");

  const save = useMutation({
    mutationFn: () =>
      magazine
        ? api.magazines.update(magazine.id, toUpdateMagazinePayload(form, uploaded?.id))
        : api.magazines.create(toCreateMagazinePayload(form, uploaded!.id)),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: MAGAZINES_QUERY_KEY });
      toast.success(magazine ? t("updatedSuccess") : saved.is_hidden ? t("createdHiddenSuccess") : t("createdSuccess"));
      onClose();
    },
    onError: (error) => toast.error(errorMessage(error, t("saveFailed"))),
  });

  const set = (patch: Partial<MagazineFormValues>) => {
    setForm((previous) => ({ ...previous, ...patch }));
    setErrors((previous) => previous.filter((field) => !(field in patch)));
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const invalid = validateMagazineForm(form);
    setErrors(invalid);
    if (invalid.length > 0) {
      document.getElementById(invalid[0] === "title" ? "magazine-title" : "magazine-date")?.focus();
      return;
    }
    if (settled) save.mutate();
  };

  const cover = file && form.cover_page ? file.thumbnails[form.cover_page - 1] : undefined;
  const linkedCover = magazine && upload.stage === "idle" ? magazineCoverUrl(magazine, config.memberAppUrl) : undefined;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !save.isPending && onClose()}>
      <DialogContent
        closeLabel={tc("close")}
        className="sm:max-h-[92dvh] sm:max-w-2xl sm:overflow-y-auto"
        // Typing the title is the first thing left to do once the PDF is on its way.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (!magazine) document.getElementById("magazine-title")?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{magazine ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-2">
            {uploadName || file ? <bdi className="max-w-full truncate">{uploadName ?? file?.file_name}</bdi> : t("linkedIssue")}
            <button
              type="button"
              onClick={onPickFile}
              disabled={save.isPending}
              className="text-blue-ink focus-visible:outline-ring min-h-11 rounded-sm font-bold underline-offset-4 outline-none hover:underline focus-visible:outline-2 sm:min-h-0"
            >
              {uploadName || file ? t("changePdf") : t("replaceWithPdf")}
            </button>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="grid min-w-0 gap-5" noValidate>
          <UploadProgress upload={upload} onPickFile={onPickFile} />

          <div className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-4 sm:grid-cols-[11.5rem_minmax(0,1fr)] sm:gap-6">
            <figure className="sm:row-span-2">
              {cover || linkedCover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={cover ?? linkedCover}
                  alt={t("cover")}
                  className="border-line bg-surface-2 w-full rounded-lg border object-cover"
                  style={{ aspectRatio: pageRatio(file) }}
                />
              ) : (
                <Skeleton className="w-full rounded-lg" style={{ aspectRatio: pageRatio(file) }} />
              )}
            </figure>

            <div className="grid min-w-0 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="magazine-title">{t("fields.title")}</Label>
                <Input
                  id="magazine-title"
                  value={form.title}
                  onChange={(event) => set({ title: event.target.value })}
                  maxLength={MAX_MAGAZINE_TITLE}
                  placeholder={t("fields.titlePlaceholder")}
                  disabled={save.isPending}
                  aria-invalid={errors.includes("title")}
                  aria-describedby={errors.includes("title") ? "magazine-title-error" : undefined}
                />
                {errors.includes("title") ? (
                  <p id="magazine-title-error" className="text-destructive text-xs">
                    {t("errors.title")}
                  </p>
                ) : null}
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="magazine-date">{t("fields.publishDate")}</Label>
                <Input
                  id="magazine-date"
                  type="date"
                  value={form.publish_date}
                  onChange={(event) => set({ publish_date: event.target.value })}
                  disabled={save.isPending}
                  aria-invalid={errors.includes("publish_date")}
                  aria-describedby={errors.includes("publish_date") ? "magazine-date-error" : undefined}
                />
                {errors.includes("publish_date") ? (
                  <p id="magazine-date-error" className="text-destructive text-xs">
                    {t("errors.publishDate")}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="col-span-2 grid gap-1.5 sm:col-span-1">
              <Label htmlFor="magazine-description">{t("fields.description")}</Label>
              <Textarea
                id="magazine-description"
                value={form.description}
                onChange={(event) => set({ description: event.target.value })}
                maxLength={MAX_MAGAZINE_DESCRIPTION}
                placeholder={t("fields.descriptionPlaceholder")}
                rows={2}
                className="resize-none"
                disabled={save.isPending}
              />
            </div>
          </div>

          {file ? (
            <CoverPicker
              file={file}
              value={form.cover_page}
              onChange={(cover_page) => set({ cover_page })}
              disabled={save.isPending}
            />
          ) : null}

          {file && file.status === "ready" && file.page_count > 2 ? (
            <DirectionPicker
              file={file}
              value={form.direction ?? file.direction}
              onChange={(direction) => set({ direction })}
              disabled={save.isPending}
            />
          ) : null}

          <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-bold">
            {t("fields.visible")}
            <Switch
              checked={!form.is_hidden}
              onCheckedChange={(visible) => set({ is_hidden: !visible })}
              disabled={save.isPending}
            />
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending || !settled}>
              {save.isPending ? <Loader2 className="animate-spin" /> : null}
              {magazine ? tc("save") : form.is_hidden ? t("saveHidden") : t("publish")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function pageRatio(file: MagazineFile | null): string {
  return file ? `${file.page_width} / ${file.page_height}` : "210 / 297";
}

function UploadProgress({ upload, onPickFile }: { upload: MagazineUpload; onPickFile: () => void }) {
  const t = useTranslations("magazinesPage.upload");
  if (upload.stage === "failed") {
    return (
      <div role="alert" className="bg-red-soft text-red-ink flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-4 py-3">
        <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 basis-48 font-medium">{t(`errors.${upload.error}`)}</p>
        <Button type="button" variant="outline" size="sm" onClick={onPickFile}>
          {t("pickAnother")}
        </Button>
      </div>
    );
  }
  if (upload.stage !== "sending" && upload.stage !== "processing") return null;

  // Sending and page-making each fill half of the one bar, so it never jumps back.
  const done =
    upload.stage === "sending" ? upload.percent / 2 : 50 + (upload.file.pages_ready / upload.file.page_count) * 50;
  const label =
    upload.stage === "processing"
      ? t("pages", { ready: upload.file.pages_ready, count: upload.file.page_count })
      : upload.percent < 100
        ? t("sending", { percent: upload.percent })
        : t("checking");
  return (
    <div className="grid gap-1.5">
      <div
        role="progressbar"
        aria-valuenow={Math.round(done)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="bg-surface-3 h-1.5 overflow-hidden rounded-full"
      >
        <div className="bg-foreground h-full rounded-full transition-[width] duration-300" style={{ width: `${done}%` }} />
      </div>
      <p className="text-ink-2 text-xs tabular">{label}</p>
    </div>
  );
}

function CoverPicker({
  file,
  value,
  onChange,
  disabled,
}: {
  file: MagazineFile;
  value: number | null;
  onChange: (page: number) => void;
  disabled: boolean;
}) {
  const t = useTranslations("magazinesPage");
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-1.5 text-sm font-bold">{t("pickCover")}</legend>
      {/* The padding leaves room for the chosen page's outline, which scrolling would clip. */}
      <div className="-mx-1.5 flex gap-2.5 overflow-x-auto p-1.5">
        {Array.from({ length: file.page_count }, (_, index) => {
          const page = index + 1;
          const src = file.thumbnails[index];
          if (!src) {
            return <Skeleton key={page} className="w-18 shrink-0 rounded-md" style={{ aspectRatio: pageRatio(file) }} />;
          }
          return (
            <button
              key={page}
              type="button"
              aria-pressed={value === page}
              aria-label={t("coverPage", { page })}
              onClick={() => onChange(page)}
              className={cn(
                "border-line focus-visible:outline-ring w-18 shrink-0 overflow-hidden rounded-md border outline-offset-2 focus-visible:outline-2",
                value === page && "outline-foreground outline-[3px]",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                loading="lazy"
                className="bg-surface-2 w-full object-cover"
                style={{ aspectRatio: pageRatio(file) }}
              />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Which way the pages turn, shown on pages 2 and 3 side by side: art that runs across them only joins up one way. */
function DirectionPicker({
  file,
  value,
  onChange,
  disabled,
}: {
  file: MagazineFile;
  value: MagazineDirection;
  onChange: (direction: MagazineDirection) => void;
  disabled: boolean;
}) {
  const t = useTranslations("magazinesPage.direction");
  return (
    <div className="flex items-center gap-4">
      <div dir={value} className="border-line flex w-26 shrink-0 overflow-hidden rounded-md border" aria-hidden="true">
        {file.thumbnails.slice(1, 3).map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className="w-1/2" />
        ))}
      </div>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <p className="text-sm font-bold">{t("label")}</p>
        <SegmentedControl
          label={t("label")}
          value={value}
          onValueChange={(next) => onChange(next as MagazineDirection)}
          options={[
            { value: "rtl", label: t("rtl") },
            { value: "ltr", label: t("ltr") },
          ]}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

/** Covers the page while a file is dragged over it. */
export function MagazineDropOverlay() {
  const t = useTranslations("magazinesPage");
  return (
    <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-[var(--scrim)] p-6">
      <div className="bg-card flex flex-col items-center gap-3 rounded-4xl px-10 py-8 shadow-[var(--shadow-float)]">
        <FileUp className="size-8" aria-hidden="true" />
        <p className="text-lg font-extrabold">{t("dropHere")}</p>
      </div>
    </div>
  );
}

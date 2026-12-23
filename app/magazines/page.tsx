"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  EllipsisVertical,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { EmptyLine, RowsSkeleton, SectionHead } from "@/components/gdg";
import { PageHeader } from "@/components/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/hooks/use-access";
import { useApi } from "@/lib/api/client";
import { ApiRequestError, errorMessage } from "@/lib/api/errors";
import type { Magazine } from "@/lib/api-types";
import { config } from "@/lib/config";
import { useFormatters } from "@/lib/format";
import {
  MAX_MAGAZINE_DESCRIPTION,
  MAX_MAGAZINE_PAGES,
  MAX_MAGAZINE_SLUG,
  MAX_MAGAZINE_TITLE,
  MAX_MAGAZINE_URL,
  resolveCoverPreviewUrl,
  toCreateMagazinePayload,
  toUpdateMagazinePayload,
  validateMagazineForm,
  type MagazineFieldError,
  type MagazineFormValues,
} from "@/lib/magazines";

const MAGAZINE_QUERY_KEY = ["magazines", "admin"] as const;

function todayRiyadh(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Riyadh" });
}

function emptyForm(): MagazineFormValues {
  return {
    title: "",
    slug: "",
    description: "",
    pdf_url: "",
    download_url: "",
    cover_image: "",
    publish_date: todayRiyadh(),
    pages: "8",
    is_hidden: false,
  };
}

function fromMagazine(m: Magazine): MagazineFormValues {
  return {
    title: m.title,
    slug: m.slug,
    description: m.description ?? "",
    pdf_url: m.pdf_url,
    download_url: m.download_url ?? "",
    cover_image: m.cover_image,
    publish_date: m.publish_date,
    pages: String(m.pages),
    is_hidden: m.is_hidden,
  };
}

function CoverThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = React.useState(false);
  const resolved = resolveCoverPreviewUrl(src, config.memberAppUrl);

  if (!resolved || failed) {
    return (
      <div className="bg-surface-2 border-line text-ink-2 flex h-16 w-12 shrink-0 items-center justify-center rounded-md border">
        <BookOpen className="size-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="bg-surface-2 border-line h-16 w-12 shrink-0 rounded-md border object-cover"
    />
  );
}

export default function MagazinesPage() {
  const t = useTranslations("magazinesPage");
  const tc = useTranslations("common.actions");
  const api = useApi();
  const fmt = useFormatters();
  const queryClient = useQueryClient();
  const { can } = useAccess();
  const canUpload = can("uploads");

  const magazinesQuery = useQuery({
    queryKey: MAGAZINE_QUERY_KEY,
    queryFn: () => api.magazines.list(true),
  });

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Magazine | null>(null);
  const [form, setForm] = React.useState<MagazineFormValues>(emptyForm);
  const [fieldErrors, setFieldErrors] = React.useState<Set<MagazineFieldError>>(() => new Set());
  const [isUploadingCover, setIsUploadingCover] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Magazine | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: MAGAZINE_QUERY_KEY });

  const createMutation = useMutation({
    mutationFn: (values: MagazineFormValues) => api.magazines.create(toCreateMagazinePayload(values)),
    onSuccess: () => {
      void invalidate();
      toast.success(t("createdSuccess"));
      setDialogOpen(false);
    },
    onError: (err) => {
      if (err instanceof ApiRequestError && err.status === 409) {
        setFieldErrors((prev) => new Set(prev).add("slug"));
        toast.error(t("slugConflict"));
        return;
      }
      toast.error(errorMessage(err, t("saveFailed")));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: MagazineFormValues }) =>
      api.magazines.update(id, toUpdateMagazinePayload(values)),
    onSuccess: () => {
      void invalidate();
      toast.success(t("updatedSuccess"));
      setDialogOpen(false);
    },
    onError: (err) => {
      if (err instanceof ApiRequestError && err.status === 409) {
        setFieldErrors((prev) => new Set(prev).add("slug"));
        toast.error(t("slugConflict"));
        return;
      }
      toast.error(errorMessage(err, t("saveFailed")));
    },
  });

  const toggleHiddenMutation = useMutation({
    mutationFn: (mag: Magazine) => api.magazines.update(mag.id, { is_hidden: !mag.is_hidden }),
    onSuccess: (updated) => {
      void invalidate();
      toast.success(updated.is_hidden ? t("hiddenSuccess") : t("shownSuccess"));
    },
    onError: (err) => {
      toast.error(errorMessage(err, t("saveFailed")));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.magazines.remove(id),
    onSuccess: () => {
      void invalidate();
      toast.success(t("deletedSuccess"));
      setDeleting(null);
    },
    onError: (err) => {
      toast.error(errorMessage(err, t("deleteFailed")));
    },
  });

  const isSaving = createMutation.isPending || updateMutation.isPending || isUploadingCover;

  const dialogSessionRef = React.useRef(0);

  const openCreate = () => {
    dialogSessionRef.current += 1;
    setEditing(null);
    setForm(emptyForm());
    setFieldErrors(new Set());
    setDialogOpen(true);
  };

  const openEdit = (mag: Magazine) => {
    dialogSessionRef.current += 1;
    setEditing(mag);
    setForm(fromMagazine(mag));
    setFieldErrors(new Set());
    setDialogOpen(true);
  };

  const updateField = <K extends keyof MagazineFormValues>(key: K, value: MagazineFormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev.has(key as MagazineFieldError)) return prev;
      const next = new Set(prev);
      next.delete(key as MagazineFieldError);
      return next;
    });
  };

  const handleCoverUpload = async (file: File) => {
    const session = dialogSessionRef.current;
    setIsUploadingCover(true);
    try {
      const { url } = await api.uploads.file(file);
      if (dialogSessionRef.current !== session) return;
      updateField("cover_image", url);
      toast.success(t("coverUploaded"));
    } catch (err) {
      if (dialogSessionRef.current !== session) return;
      toast.error(errorMessage(err, t("coverUploadFailed")));
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateMagazineForm(form);
    if (errors.length > 0) {
      setFieldErrors(new Set(errors));
      return;
    }
    if (editing) {
      updateMutation.mutate({ id: editing.id, values: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const magazines = magazinesQuery.data ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5">
      <PageHeader title={t("title")} description={t("subtitle")}>
        <Button onClick={openCreate} disabled={magazinesQuery.isPending}>
          <Plus />
          {t("addMagazine")}
        </Button>
      </PageHeader>

      <section className="flex flex-col gap-3">
        <SectionHead
          title={t("issuesTitle")}
          count={magazinesQuery.isPending ? undefined : magazines.length}
        />

        {magazinesQuery.isPending ? (
          <RowsSkeleton rows={4} />
        ) : magazinesQuery.isError ? (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>{t("loadFailed")}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{t("loadFailedDescription")}</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void magazinesQuery.refetch()}
                disabled={magazinesQuery.isFetching}
              >
                {tc("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : magazines.length === 0 ? (
          <EmptyLine>{t("empty")}</EmptyLine>
        ) : (
          <ul className="bg-card border-line divide-line divide-y overflow-hidden rounded-xl border">
            {magazines.map((mag) => {
              const formattedDate = fmt.custom(`${mag.publish_date}T12:00:00`, {
                year: "numeric",
                month: "short",
                day: "numeric",
              });
              const publicHref = `${config.memberAppUrl.replace(/\/$/, "")}/magazines/${mag.slug}`;
              return (
                <li
                  key={mag.id}
                  className="flex items-start gap-3.5 px-4 py-3.5 sm:items-center"
                >
                  <CoverThumb src={mag.cover_image} alt={mag.title} />

                  <div className="min-w-0 flex-1 space-y-1 text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="line-clamp-2 text-[15px] leading-snug font-bold">
                        <bdi>{mag.title}</bdi>
                      </p>
                      {mag.is_hidden && (
                        <Badge variant="secondary">
                          <EyeOff />
                          {t("hidden")}
                        </Badge>
                      )}
                    </div>

                    {mag.description ? (
                      <p className="text-ink-2 line-clamp-2 text-sm">
                        <bdi>{mag.description}</bdi>
                      </p>
                    ) : null}

                    <div className="text-ink-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1 tabular">
                        <Calendar className="size-3.5" aria-hidden="true" />
                        {formattedDate}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular">
                        <FileText className="size-3.5" aria-hidden="true" />
                        {t("pagesCount", { count: mag.pages })}
                      </span>
                      <span className="font-mono text-[11.5px]">
                        <bdi dir="ltr">/{mag.slug}</bdi>
                      </span>
                    </div>
                  </div>

                  {/* Desktop inline row actions */}
                  <div className="hidden shrink-0 items-center gap-1 sm:flex">
                    {!mag.is_hidden ? (
                      <Button
                        asChild
                        variant="ghost"
                        size="icon-sm"
                        title={t("openPublic")}
                        aria-label={t("openPublicAria", { title: mag.title })}
                      >
                        <a href={publicHref} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="size-4" />
                        </a>
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => toggleHiddenMutation.mutate(mag)}
                      disabled={toggleHiddenMutation.isPending}
                      title={mag.is_hidden ? t("showIssue") : t("hideIssue")}
                      aria-label={mag.is_hidden ? t("showIssue") : t("hideIssue")}
                    >
                      {mag.is_hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(mag)}>
                      <Pencil />
                      {tc("edit")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleting(mag)}
                      aria-label={tc("delete")}
                      className="text-ink-2 hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>

                  {/* Phone menu */}
                  <div className="shrink-0 sm:hidden">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t("moreActions", { title: mag.title })}
                        >
                          <EllipsisVertical className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-44">
                        {!mag.is_hidden ? (
                          <DropdownMenuItem asChild>
                            <a href={publicHref} target="_blank" rel="noopener noreferrer">
                              <ExternalLink />
                              {t("openPublic")}
                            </a>
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem onSelect={() => openEdit(mag)}>
                          <Pencil />
                          {tc("edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => toggleHiddenMutation.mutate(mag)}>
                          {mag.is_hidden ? <Eye /> : <EyeOff />}
                          {mag.is_hidden ? t("showIssue") : t("hideIssue")}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(mag)}>
                          <Trash2 />
                          {tc("delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <Dialog
        open={dialogOpen}
        onOpenChange={(next) => {
          if (!next && isSaving) return;
          if (!next) dialogSessionRef.current += 1;
          setDialogOpen(next);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? t("editTitle") : t("addTitle")}</DialogTitle>
            <DialogDescription>
              {editing ? t("editDescription") : t("addDescription")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="mag-title">{t("fields.title")}</Label>
              <Input
                id="mag-title"
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                maxLength={MAX_MAGAZINE_TITLE}
                placeholder={t("fields.titlePlaceholder")}
                disabled={isSaving}
                aria-invalid={fieldErrors.has("title")}
              />
              {fieldErrors.has("title") && (
                <p className="text-destructive text-xs">{t("errors.title")}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="mag-date">{t("fields.publishDate")}</Label>
                <Input
                  id="mag-date"
                  type="date"
                  value={form.publish_date}
                  onChange={(e) => updateField("publish_date", e.target.value)}
                  disabled={isSaving}
                  aria-invalid={fieldErrors.has("publish_date")}
                />
                {fieldErrors.has("publish_date") && (
                  <p className="text-destructive text-xs">{t("errors.publishDate")}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mag-pages">{t("fields.pages")}</Label>
                <Input
                  id="mag-pages"
                  type="number"
                  min={1}
                  max={MAX_MAGAZINE_PAGES}
                  className="tabular"
                  value={form.pages}
                  onChange={(e) => updateField("pages", e.target.value)}
                  disabled={isSaving}
                  aria-invalid={fieldErrors.has("pages")}
                />
                {fieldErrors.has("pages") && (
                  <p className="text-destructive text-xs">{t("errors.pages")}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mag-pdf-url">{t("fields.pdfUrl")}</Label>
              <Input
                id="mag-pdf-url"
                dir="ltr"
                value={form.pdf_url}
                onChange={(e) => updateField("pdf_url", e.target.value)}
                maxLength={MAX_MAGAZINE_URL}
                placeholder="https://heyzine.com/flip-book/..."
                disabled={isSaving}
                aria-invalid={fieldErrors.has("pdf_url")}
              />
              {fieldErrors.has("pdf_url") && (
                <p className="text-destructive text-xs">{t("errors.pdfUrl")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mag-download-url">{t("fields.downloadUrl")}</Label>
              <Input
                id="mag-download-url"
                dir="ltr"
                value={form.download_url}
                onChange={(e) => updateField("download_url", e.target.value)}
                maxLength={MAX_MAGAZINE_URL}
                placeholder="https://cdnm.heyzine.com/files/uploaded/..."
                disabled={isSaving}
                aria-invalid={fieldErrors.has("download_url")}
              />
              <p className="text-ink-2 text-xs">{t("fields.downloadUrlHint")}</p>
              {fieldErrors.has("download_url") && (
                <p className="text-destructive text-xs">{t("errors.downloadUrl")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="mag-cover">{t("fields.coverImage")}</Label>
                {canUpload && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void handleCoverUpload(file);
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      disabled={isSaving}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {isUploadingCover ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Upload className="size-3.5" />
                      )}
                      {t("fields.uploadCover")}
                    </Button>
                  </>
                )}
              </div>
              <Input
                id="mag-cover"
                dir="ltr"
                value={form.cover_image}
                onChange={(e) => updateField("cover_image", e.target.value)}
                maxLength={MAX_MAGAZINE_URL}
                placeholder="https://... or /magazine/cover.jpg"
                disabled={isSaving}
                aria-invalid={fieldErrors.has("cover_image")}
              />
              {fieldErrors.has("cover_image") && (
                <p className="text-destructive text-xs">{t("errors.coverImage")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mag-slug">{t("fields.slug")}</Label>
              <Input
                id="mag-slug"
                dir="ltr"
                value={form.slug}
                onChange={(e) => updateField("slug", e.target.value)}
                maxLength={MAX_MAGAZINE_SLUG}
                placeholder="gdg-volume-7"
                disabled={isSaving}
                aria-invalid={fieldErrors.has("slug")}
              />
              <p className="text-ink-2 text-xs">
                {editing ? t("fields.slugEditHint") : t("fields.slugHint")}
              </p>
              {fieldErrors.has("slug") && (
                <p className="text-destructive text-xs">{t("errors.slug")}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mag-description">{t("fields.description")}</Label>
              <Textarea
                id="mag-description"
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                maxLength={MAX_MAGAZINE_DESCRIPTION}
                placeholder={t("fields.descriptionPlaceholder")}
                rows={3}
                disabled={isSaving}
                className="resize-none"
                aria-invalid={fieldErrors.has("description")}
              />
              {fieldErrors.has("description") && (
                <p className="text-destructive text-xs">{t("errors.description")}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="mag-hidden"
                checked={form.is_hidden}
                onChange={(e) => updateField("is_hidden", e.target.checked)}
                disabled={isSaving}
                className="size-5 accent-[var(--foreground)]"
              />
              <label htmlFor="mag-hidden" className="text-sm font-medium">
                {t("fields.isHidden")}
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSaving}
              >
                {tc("cancel")}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {createMutation.isPending || updateMutation.isPending ? (
                  <>
                    <Loader2 className="animate-spin" />
                    {t("saving")}
                  </>
                ) : editing ? (
                  tc("save")
                ) : (
                  t("createIssue")
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting ? t("deleteDescription", { title: deleting.title }) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (deleting) deleteMutation.mutate(deleting.id);
              }}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="animate-spin" />
                  {t("deleting")}
                </>
              ) : (
                tc("delete")
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

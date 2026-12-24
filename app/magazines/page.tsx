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
  Trash2,
  Upload,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { EmptyLine, RowsSkeleton, SectionHead } from "@/components/gdg";
import { MagazineDialog, MagazineDropOverlay, MAGAZINES_QUERY_KEY } from "@/components/magazine-dialog";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMagazineUpload } from "@/hooks/use-magazine-upload";
import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import type { Magazine } from "@/lib/api-types";
import { config } from "@/lib/config";
import { useFormatters } from "@/lib/format";
import { magazineCoverUrl } from "@/lib/magazines";

function CoverThumb({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <div className="bg-surface-2 border-line text-ink-2 flex h-16 w-12 shrink-0 items-center justify-center rounded-md border">
        <BookOpen className="size-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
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

  const magazinesQuery = useQuery({
    queryKey: MAGAZINES_QUERY_KEY,
    queryFn: () => api.magazines.list(true),
  });

  // `opened` counts openings, so each one mounts a fresh form.
  const [dialog, setDialog] = React.useState<{ open: boolean; magazine: Magazine | null; opened: number }>({
    open: false,
    magazine: null,
    opened: 0,
  });
  const [deleting, setDeleting] = React.useState<Magazine | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const { upload, start, reset } = useMagazineUpload();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const show = (magazine: Magazine | null) =>
    setDialog((previous) => ({ open: true, magazine, opened: previous.opened + 1 }));

  const openEdit = (magazine: Magazine) => {
    reset();
    show(magazine);
  };

  const closeDialog = () => {
    setDialog((previous) => ({ ...previous, open: false }));
    reset();
  };

  const pickFile = () => fileInputRef.current?.click();

  /** A PDF chosen or dropped with the dialog shut is a new issue. With it open, it is that issue's PDF. */
  const takeFile = (file: File | undefined) => {
    if (!file) return;
    if (!dialog.open) show(null);
    void start(file);
  };

  const dropHandlers = {
    onDragOver: (event: React.DragEvent) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: (event: React.DragEvent) => {
      // Moving between children also leaves: only the page's own edge counts.
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      setDragging(false);
      takeFile(event.dataTransfer.files[0]);
    },
  };

  const invalidate = () => queryClient.invalidateQueries({ queryKey: MAGAZINES_QUERY_KEY });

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

  const magazines = magazinesQuery.data ?? [];

  return (
    // The height makes the empty space under a short list take a dropped file too.
    <div className="mx-auto flex min-h-[70dvh] w-full max-w-[1280px] lg:mx-0 flex-col gap-5" {...dropHandlers}>
      {dragging ? <MagazineDropOverlay /> : null}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        aria-label={t("addMagazine")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be picked again after a failure.
          event.target.value = "";
          takeFile(file);
        }}
      />
      <PageHeader title={t("title")} description={t("subtitle")}>
        <Button onClick={pickFile}>
          <Upload />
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
                  <CoverThumb src={magazineCoverUrl(mag, config.memberAppUrl)} alt="" />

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

      <MagazineDialog
        key={dialog.opened}
        open={dialog.open}
        onClose={closeDialog}
        magazine={dialog.magazine}
        upload={upload}
        onPickFile={pickFile}
      />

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

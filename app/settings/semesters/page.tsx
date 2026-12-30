"use client";

import * as React from "react";
import { AlertCircle, CalendarPlus, CalendarRange, CheckCircle2, EyeOff, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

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
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/gdg";
import { Skeleton } from "@/components/ui/skeleton";
import { OPENS_ROW } from "@/components/list-card";
import { Page, PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowTitle } from "@/components/ui/table";
import { Chip } from "@/components/ui/chip";
import { IconButton } from "@/components/ui/icon-button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { SemesterDialog } from "@/components/manage-semesters/semester-dialog";
import { useCreateSemester, useDeleteSemester, useSemesters, useUpdateSemester } from "@/hooks/use-semesters";
import type { Semester, SemesterInput } from "@/lib/api-types";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale, isolate } from "@/lib/format";

export default function ManageSemestersPage() {
  const t = useTranslations("semestersPage");
  const tn = useTranslations("nav");
  const tc = useTranslations("common.actions");
  const locale = useLocale();
  // The API sends plain YYYY-MM-DD; reading it as UTC keeps the day from shifting.
  const dates = React.useMemo(
    () => new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
    [locale],
  );
  const day = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`);
  const formatDate = (isoDate: string) => dates.format(day(isoDate));
  const formatRange = (start: string, end: string) => dates.formatRange(day(start), day(end));
  const { data: semesters, isLoading, error } = useSemesters();
  const createSemester = useCreateSemester();
  const updateSemester = useUpdateSemester();
  const deleteSemester = useDeleteSemester();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Semester | null>(null);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<Semester | null>(null);

  const rows = semesters ?? [];
  const isSaving = createSemester.isPending || updateSemester.isPending;

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (semester: Semester) => {
    setEditing(semester);
    setDialogOpen(true);
  };

  const handleSubmit = async (payload: SemesterInput) => {
    try {
      const saved = editing
        ? await updateSemester.mutateAsync({ id: editing.id, payload })
        : await createSemester.mutateAsync(payload);
      toast.success(t(editing ? "semesterUpdated" : "semesterAdded", { name: saved.name }));
      setDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("saveFailed"));
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteSemester.mutateAsync(pendingDelete.id);
      toast.success(t("semesterDeleted", { name: isolate(pendingDelete.name) }));
      setDeleteOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("deleteFailed"));
    }
  };

  const renderBadges = (semester: Semester) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {semester.is_current && (
        <Chip tone="green">
          <CheckCircle2 />
          {t("current")}
        </Chip>
      )}
      {!semester.is_public && (
        <Chip tone="outline">
          <EyeOff />
          {t("private")}
        </Chip>
      )}
    </div>
  );

  const renderActions = (semester: Semester) => (
    <div className="relative z-1 flex items-center justify-end gap-1">
      <IconButton label={t("editSr", { name: semester.name })} size="sm" className="text-ink-2" onClick={() => openEdit(semester)}>
        <Pencil className="h-4 w-4" />
      </IconButton>
      <IconButton
        label={t("deleteSr", { name: semester.name })} size="sm"
        className="text-ink-2 hover:text-red-ink hover:bg-red-soft"
        onClick={() => { setPendingDelete(semester); setDeleteOpen(true); }}
      >
        <Trash2 className="h-4 w-4" />
      </IconButton>
    </div>
  );

  return (
    <Page>
      <PageHeader title={t("title")} description={t("subtitle")} back={{ href: "/settings", label: tn("settings") }}>
        <Button onClick={openAdd}>
          <CalendarPlus className="h-4 w-4" />
          {t("addSemester")}
        </Button>
      </PageHeader>

      {isLoading && <Skeleton className="h-[240px] w-full" />}

      {!isLoading && error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>{t("loadFailed")}</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      {!isLoading && !error && (
        <section aria-label={t("title")}>
          <Card as="div" flush>
            {rows.length === 0 ? (
              <EmptyState>{t("noneYet")}</EmptyState>
            ) : (
              <>
              {/* Phones: one row per semester - name, codes and dates, badges, actions. */}
              <ul className="flex flex-col md:hidden">
                {rows.map((semester) => (
                  <li key={semester.id} className="border-line has-[[data-open]:hover]:bg-surface-2 relative flex items-start gap-3 border-b py-3.5 ps-4 pe-2 transition-colors last:border-b-0">
                    <IconTile tone={semester.is_current ? "green" : "gray"} icon={CalendarRange} size="sm" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <button type="button" data-open="" aria-haspopup="dialog" onClick={() => openEdit(semester)} className={OPENS_ROW}>
                        <bdi>{semester.name}</bdi>
                      </button>
                      <span className="text-ink-2 tabular text-[13px]">
                        {semester.hijri_code} · {semester.gregorian_code}
                      </span>
                      <span className="text-ink-2 tabular text-[13px]">
                        {formatRange(semester.start_date, semester.end_date)}
                      </span>
                      {renderBadges(semester)}
                    </div>
                    {renderActions(semester)}
                  </li>
                ))}
              </ul>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("columnName")}</TableHead>
                      <TableHead>{t("columnHijriCode")}</TableHead>
                      <TableHead>{t("columnGregorianCode")}</TableHead>
                      <TableHead>{t("columnStarts")}</TableHead>
                      <TableHead>{t("columnEnds")}</TableHead>
                      <TableHead>{t("columnStatus")}</TableHead>
                      <TableHead className="text-end">{t("columnActions")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((semester) => (
                      <TableRow key={semester.id} onOpen={() => openEdit(semester)}>
                        <TableCell><TableRowTitle onClick={() => openEdit(semester)}><bdi>{semester.name}</bdi></TableRowTitle></TableCell>
                        <TableCell className="tabular">{semester.hijri_code}</TableCell>
                        <TableCell className="tabular">{semester.gregorian_code}</TableCell>
                        <TableCell className="tabular">{formatDate(semester.start_date)}</TableCell>
                        <TableCell className="tabular">{formatDate(semester.end_date)}</TableCell>
                        <TableCell>
                          {renderBadges(semester)}
                        </TableCell>
                        <TableCell>
                          {renderActions(semester)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              </>
            )}
          </Card>
        </section>
      )}

      <SemesterDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
        }}
        semester={editing}
        onSubmit={handleSubmit}
        isLoading={isSaving}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteConfirmTitle", { name: isolate(pendingDelete?.name ?? "") })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteSemester.isPending}>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="danger" onClick={handleDelete} disabled={deleteSemester.isPending}>
              {deleteSemester.isPending ? t("deleting") : t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Page>
  );
}

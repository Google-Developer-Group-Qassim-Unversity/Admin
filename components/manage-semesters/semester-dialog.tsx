"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Semester, SemesterInput, SemesterTerm } from "@/lib/api-types";
import { useTranslations } from "next-intl";
import { isolate } from "@/lib/format";

export interface SemesterFormValues {
  term: SemesterTerm;
  hijri_year: string;
  academic_year_start: string;
  start_date: string;
  end_date: string;
  is_public: boolean;
}

interface SemesterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The semester being edited, or null when adding a new one. */
  semester: Semester | null;
  onSubmit: (values: SemesterInput) => void;
  isLoading?: boolean;
}

const EMPTY_FORM: SemesterFormValues = {
  term: "first",
  hijri_year: "",
  academic_year_start: "",
  start_date: "",
  end_date: "",
  is_public: true,
};

const TERMS: SemesterTerm[] = ["first", "second", "summer"];

/**
 * What the database will generate - the same expressions as the `semesters`
 * generated columns (see Backend/app/DB/schema.py). Shown as a preview only;
 * the saved row's codes always come back from the API.
 */
function previewCodes(term: SemesterTerm, hijriYear: number, academicYearStart: number) {
  const hijriDigit = { first: 1, second: 2, summer: 5 }[term];
  const gregorianDigit = { first: 1, second: 2, summer: 3 }[term];
  const season = { first: "Fall", second: "Spring", summer: "Summer" }[term];
  return {
    hijriCode: (hijriYear % 100) * 10 + hijriDigit,
    gregorianCode: (academicYearStart % 100) * 10 + gregorianDigit,
    name: `${season} ${academicYearStart + (term === "first" ? 0 : 1)}`,
  };
}

function parseYear(value: string, min: number, max: number): number | null {
  const year = Number(value);
  return Number.isInteger(year) && year >= min && year <= max ? year : null;
}

export function SemesterDialog({ open, onOpenChange, semester, onSubmit, isLoading = false }: SemesterDialogProps) {
  const t = useTranslations("semesterDialog");
  const tc = useTranslations("common.actions");
  const isEditing = semester !== null;
  const [values, setValues] = React.useState<SemesterFormValues>(EMPTY_FORM);

  React.useEffect(() => {
    if (!open) return;
    setValues(
      semester
        ? {
            term: semester.term,
            hijri_year: String(semester.hijri_year),
            academic_year_start: String(semester.academic_year_start),
            start_date: semester.start_date,
            end_date: semester.end_date,
            is_public: semester.is_public,
          }
        : EMPTY_FORM
    );
  }, [open, semester]);

  const hijriYear = parseYear(values.hijri_year, 1400, 1499);
  const academicYearStart = parseYear(values.academic_year_start, 2000, 2099);
  const hijriYearError = values.hijri_year && hijriYear === null ? t("hijriYearRange") : null;
  const academicYearError = values.academic_year_start && academicYearStart === null ? t("academicYearRange") : null;
  const preview =
    hijriYear !== null && academicYearStart !== null ? previewCodes(values.term, hijriYear, academicYearStart) : null;

  const dateError =
    values.start_date && values.end_date && values.end_date < values.start_date ? t("endAfterStart") : null;

  const canSubmit =
    !isLoading && preview !== null && !dateError && values.start_date !== "" && values.end_date !== "";

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || hijriYear === null || academicYearStart === null) return;
    onSubmit({
      term: values.term,
      hijri_year: hijriYear,
      academic_year_start: academicYearStart,
      start_date: values.start_date,
      end_date: values.end_date,
      is_public: values.is_public,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{isEditing ? t("editTitle", { name: isolate(semester.name) }) : t("addTitle")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="semester-term">{t("term")}</Label>
              <Select
                value={values.term}
                onValueChange={(term) => setValues((v) => ({ ...v, term: term as SemesterTerm }))}
              >
                <SelectTrigger id="semester-term" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TERMS.map((term) => (
                    <SelectItem key={term} value={term}>
                      {t(`terms.${term}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="semester-hijri-year">{t("hijriYear")}</Label>
                <Input
                  id="semester-hijri-year"
                  inputMode="numeric"
                  placeholder="1447"
                  value={values.hijri_year}
                  onChange={(e) => setValues((v) => ({ ...v, hijri_year: e.target.value.trim() }))}
                  aria-invalid={!!hijriYearError}
                />
                {hijriYearError && <p className="text-xs text-destructive">{hijriYearError}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="semester-academic-year">{t("academicYearStart")}</Label>
                <Input
                  id="semester-academic-year"
                  inputMode="numeric"
                  placeholder="2025"
                  value={values.academic_year_start}
                  onChange={(e) => setValues((v) => ({ ...v, academic_year_start: e.target.value.trim() }))}
                  aria-invalid={!!academicYearError}
                />
                {academicYearError && <p className="text-xs text-destructive">{academicYearError}</p>}
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              {preview
                ? t("codesPreview", {
                    name: preview.name,
                    hijriCode: preview.hijriCode,
                    gregorianCode: preview.gregorianCode,
                  })
                : t("codesHint")}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="semester-start">{t("startDate")}</Label>
                <DateField
                  id="semester-start"
                  years
                  placeholder={t("selectDate")}
                  value={values.start_date}
                  onValueChange={(start_date) => setValues((v) => ({ ...v, start_date }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="semester-end">{t("endDate")}</Label>
                <DateField
                  id="semester-end"
                  years
                  placeholder={t("selectDate")}
                  value={values.end_date}
                  onValueChange={(end_date) => setValues((v) => ({ ...v, end_date }))}
                  min={values.start_date}
                  invalid={!!dateError}
                />
              </div>
            </div>
            {dateError && <p className="text-xs text-destructive">{dateError}</p>}
            <p className="text-xs text-muted-foreground">{t("datesHint")}</p>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <Label htmlFor="semester-public">{t("publiclyVisible")}</Label>
                <p className="text-xs text-muted-foreground">{t("publiclyVisibleHint")}</p>
              </div>
              <Switch
                id="semester-public"
                checked={values.is_public}
                onCheckedChange={(checked) => setValues((v) => ({ ...v, is_public: checked }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {isLoading ? t("saving") : isEditing ? t("saveChanges") : t("addSemester")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import * as React from "react";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";

import type { DaySelectDialogProps } from "./types";
import { useTranslations } from "next-intl";

import { useDayLabels } from "./day-labels";

export function DaySelectDialog({
  open,
  onOpenChange,
  days,
  onConfirm,
  memberCount,
  isSubmitting,
}: DaySelectDialogProps) {
  const t = useTranslations("attendance.daySelect");
  const labels = useDayLabels(days);
  const tc = useTranslations("common.actions");
  const [mode, setMode] = React.useState<"single" | "all">("single");
  const [selectedDay, setSelectedDay] = React.useState<string>();

  const day = selectedDay ?? days[0].id;

  const handleConfirm = () => {
    if (mode === "all") {
      onConfirm(days.map((d) => d.id));
    } else {
      onConfirm([day]);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("description", { count: memberCount })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-3">
          <Toggle
            label={t("title")}
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "single", label: t("oneDay") },
              { value: "all", label: t("allDays", { count: days.length }) },
            ]}
            disabled={isSubmitting}
          />
          {mode === "single" ? (
            <Select value={day} onValueChange={setSelectedDay} disabled={isSubmitting}>
              <SelectTrigger aria-label={t("oneDay")} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {days.map((day) => (
                  <SelectItem key={day.id} value={day.id}>
                    {labels.get(day.id)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>{tc("cancel")}</AlertDialogCancel>
          <AlertDialogAction loading={isSubmitting} onClick={handleConfirm} disabled={isSubmitting}>
            {t("markAttendance")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

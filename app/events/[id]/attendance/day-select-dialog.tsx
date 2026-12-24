"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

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
        <div className="space-y-3 py-2">
          <label className="flex min-h-10 items-center gap-3">
            <input
              type="radio"
              checked={mode === "single"}
              onChange={() => setMode("single")}
              className="h-5 w-5 shrink-0 accent-primary sm:h-4 sm:w-4"
            />
            <Select
              value={day}
              onValueChange={setSelectedDay}
              disabled={mode !== "single"}
            >
              <SelectTrigger className="flex-1 sm:w-64 sm:flex-none">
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
          </label>
          <label className="flex min-h-10 items-center gap-3">
            <input
              type="radio"
              checked={mode === "all"}
              onChange={() => setMode("all")}
              className="h-5 w-5 shrink-0 accent-primary sm:h-4 sm:w-4"
            />
            <span className="text-sm">{t("allDays", { count: days.length })}</span>
          </label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>{tc("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {t("markAttendance")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

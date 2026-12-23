"use client";

import * as React from "react";
import { UserPlus, UserMinus, Upload, Loader2, Mail } from "lucide-react";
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

import { useApi } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { useMarkAttendanceManual, useRemoveAttendanceManual } from "@/hooks/use-event";
import type { EventDay, Member, AttendanceRecord } from "@/lib/api-types";
import { CreateMemberDialog } from "@/components/manage-members/create-member-dialog";

import type { Tab, ConfirmDialogState } from "./types";
import { DISPLAY_LIMIT } from "./types";
import { useFuzzySearch } from "@/lib/search-utils";
import { MemberSelectionTab } from "./member-selection-tab";
import { BackfillTab } from "./backfill-tab";
import { DaySelectDialog } from "./day-select-dialog";
import { ConfirmDialog } from "./confirm-dialog";
import { CertificateTab } from "./certificate-tab";
import { useTranslations } from "next-intl";

interface ManageAttendanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: Tab;
  eventId: number;
  days: EventDay[];
  attendanceData?: AttendanceRecord[];
}

export function ManageAttendanceDialog({
  open,
  onOpenChange,
  initialTab = "mark",
  eventId,
  days,
  attendanceData = [],
}: ManageAttendanceDialogProps) {
  const t = useTranslations("attendance.manageDialog");
  const tc = useTranslations("common.actions");
  const api = useApi();

  const [activeTab, setActiveTab] = React.useState<Tab>(initialTab);
  React.useEffect(() => {
    if (open) setActiveTab(initialTab);
  }, [open, initialTab]);
  const [allMembers, setAllMembers] = React.useState<Member[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedMemberIds, setSelectedMemberIds] = React.useState<Set<number>>(new Set());
  const isMultiDay = days.length > 1;
  const [selectedDay, setSelectedDay] = React.useState(days[0].id);
  const [backfillDay, setBackfillDay] = React.useState(days[0].id);
  const [daySelectDialogOpen, setDaySelectDialogOpen] = React.useState(false);
  const [confirmDialog, setConfirmDialog] = React.useState<ConfirmDialogState | null>(null);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);

  const markMutation = useMarkAttendanceManual();
  const removeMutation = useRemoveAttendanceManual();

  const isSubmitting = markMutation.isPending || removeMutation.isPending;

  const fetchAllMembers = React.useCallback(async () => {
    setIsLoadingMembers(true);
    try {
      const data = await api.members.list();
      const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));
      setAllMembers(sorted);
    } catch (err) {
      toast.error(t("loadMembersFailed", { error: errorMessage(err, "An unexpected error occurred") }));
    } finally {
      setIsLoadingMembers(false);
    }
  }, [api, t]);

  React.useEffect(() => {
    if (open && activeTab === "mark" && allMembers.length === 0) {
      fetchAllMembers();
    }
  }, [open, activeTab, allMembers.length, fetchAllMembers]);

  const selectedDayNumber = days.findIndex((day) => day.id === selectedDay) + 1;

  const attendedMembers = React.useMemo(() => {
    if (activeTab !== "remove") return [];

    return attendanceData
      .filter((record) => record.days.some((day) => day.event_day_id === selectedDay))
      .map((record) => record.Member);
  }, [attendanceData, activeTab, selectedDay]);

  const sourceMembers = React.useMemo(() => {
    return activeTab === "remove" ? attendedMembers : allMembers;
  }, [activeTab, attendedMembers, allMembers]);

  const unselectedMembers = React.useMemo(() => {
    return sourceMembers.filter((m) => !selectedMemberIds.has(m.id));
  }, [sourceMembers, selectedMemberIds]);

  const fuzzyResults = useFuzzySearch(unselectedMembers, searchQuery, ["name", "uni_id", "email"], {
    limit: activeTab === "remove" ? undefined : DISPLAY_LIMIT,
  });

  const availableMembers = searchQuery.trim()
    ? fuzzyResults
    : activeTab === "remove"
      ? unselectedMembers
      : unselectedMembers.slice(0, DISPLAY_LIMIT);

  const totalAvailable = React.useMemo(() => {
    if (activeTab === "remove") {
      return attendedMembers.length;
    }
    return allMembers.length - selectedMemberIds.size;
  }, [activeTab, allMembers.length, selectedMemberIds.size, attendedMembers.length]);

  const selectedMembers = React.useMemo(() => {
    const source = activeTab === "remove" ? attendedMembers : allMembers;
    return source.filter((m) => selectedMemberIds.has(m.id));
  }, [allMembers, attendedMembers, selectedMemberIds, activeTab]);

  const handleAddMember = (memberId: number) => {
    setSelectedMemberIds((prev) => new Set(prev).add(memberId));
  };

  const handleRemoveMember = (memberId: number) => {
    setSelectedMemberIds((prev) => {
      const next = new Set(prev);
      next.delete(memberId);
      return next;
    });
  };

  const handleClearAll = () => {
    setSelectedMemberIds(new Set());
  };

  const handleCreatedMember = React.useCallback((member: Member) => {
    setAllMembers((prev) => [...prev, member].sort((a, b) => a.name.localeCompare(b.name)));
    setSelectedMemberIds((prev) => new Set(prev).add(member.id));
  }, []);

  const handleMark = async (eventDayIds: string[]) => {
    const ids = [...selectedMemberIds];
    const result = await markMutation.mutateAsync({
      eventId,
      memberIds: ids,
      eventDayIds,
    });
    toast.success(t("markedSuccess", { count: result.success }));
    if (result.failed > 0) {
      toast.warning(t("markedFailedWarning", { count: result.failed }));
    }
    setDaySelectDialogOpen(false);
    onOpenChange(false);
  };

  const handleRemove = () => {
    const memberNames = selectedMembers.map((m) => m.name);
    setConfirmDialog({
      open: true,
      title: t("removeTitle"),
      description: t("removeDescription", { count: selectedMemberIds.size, day: selectedDayNumber }),
      items: memberNames,
      onConfirm: async () => {
        const ids = [...selectedMemberIds];
        const result = await removeMutation.mutateAsync({
          eventId,
          memberIds: ids,
          eventDayIds: [selectedDay],
        });
        toast.success(t("removedSuccess", { count: result.success }));
        if (result.failed > 0) {
          toast.warning(t("removedFailedWarning", { count: result.failed }));
        }
        setConfirmDialog(null);
        onOpenChange(false);
      },
    });
  };

  const handleBackfillComplete = () => {
    onOpenChange(false);
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "mark", label: t("tabs.mark"), icon: <UserPlus className="h-4 w-4" /> },
    { id: "remove", label: t("tabs.remove"), icon: <UserMinus className="h-4 w-4" /> },
    { id: "backfill", label: t("tabs.backfill"), icon: <Upload className="h-4 w-4" /> },
    { id: "emails", label: t("tabs.emails"), icon: <Mail className="h-4 w-4" /> },
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent onCloseAutoFocus={() => {
          if (open) return;
          setSelectedMemberIds(new Set());
          setSearchQuery("");
          setActiveTab("mark");
          setSelectedDay(days[0].id);
          setBackfillDay(days[0].id);
        }} className="flex h-[88dvh] flex-col gap-4 overflow-hidden sm:h-[80vh] sm:max-w-3xl sm:gap-5">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>
              {t("description")}
            </DialogDescription>
          </DialogHeader>

          {/* Four tabs never fit a phone: the strip scrolls sideways instead of squashing. */}
          <div className="no-scrollbar -mx-5 shrink-0 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <div role="tablist" className="bg-surface-3 dark:bg-surface-2 flex w-max min-w-full gap-0.5 rounded-2xl p-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedMemberIds(new Set());
                  setSearchQuery("");
                }}
                className={`focus-visible:outline-ring flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold whitespace-nowrap outline-none transition-colors focus-visible:outline-2 pointer-coarse:min-h-11 sm:flex-1 ${
                  activeTab === tab.id ? "bg-card dark:bg-surface-3 text-foreground shadow-[var(--e1)]" : "text-ink-2 hover:text-foreground"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {activeTab === "mark" && (
              <MemberSelectionTab
                isLoading={isLoadingMembers}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                availableMembers={availableMembers}
                totalAvailable={totalAvailable}
                selectedMembers={selectedMembers}
                onAdd={handleAddMember}
                onRemove={handleRemoveMember}
                onClearAll={handleClearAll}
                days={days}
                selectedDay={selectedDay}
                onDayChange={setSelectedDay}
                onCreateMember={() => setIsCreateDialogOpen(true)}
              />
            )}

            {activeTab === "remove" && (
              <MemberSelectionTab
                isLoading={false}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                availableMembers={availableMembers}
                totalAvailable={totalAvailable}
                selectedMembers={selectedMembers}
                onAdd={handleAddMember}
                onRemove={handleRemoveMember}
                onClearAll={handleClearAll}
                days={days}
                selectedDay={selectedDay}
                onDayChange={setSelectedDay}
                isRemoveMode
              />
            )}

            {activeTab === "backfill" && (
              <BackfillTab
                days={days}
                selectedDay={backfillDay}
                onDayChange={setBackfillDay}
                onBackfillComplete={handleBackfillComplete}
                eventId={eventId}
              />
            )}

            {activeTab === "emails" && (
              <CertificateTab eventId={eventId} />
            )}
          </div>

          {activeTab !== "backfill" && activeTab !== "emails" && (
            <DialogFooter className="border-line shrink-0 border-t pt-4">
              {/* The sheet already has a close button and swipes away; on a phone
                  the footer keeps only the action, full width and in thumb reach. */}
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="max-sm:hidden"
              >
                {tc("cancel")}
              </Button>
              {activeTab === "mark" && (
                <Button
                  variant="default"
                  onClick={() => (isMultiDay ? setDaySelectDialogOpen(true) : handleMark([days[0].id]))}
                  disabled={selectedMemberIds.size === 0 || isSubmitting}
                >
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <UserPlus />
                  )}
                  {t("markButton", { count: selectedMemberIds.size })}
                </Button>
              )}
              {activeTab === "remove" && (
                <Button
                  variant="destructive"
                  onClick={handleRemove}
                  disabled={selectedMemberIds.size === 0 || isSubmitting}
                >
                  {isSubmitting ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <UserMinus />
                  )}
                  {t("removeButton", { count: selectedMemberIds.size })}
                  {isMultiDay && t("forDay", { day: selectedDayNumber })}
                </Button>
              )}
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        dialog={confirmDialog}
        onOpenChange={() => setConfirmDialog(null)}
        isSubmitting={isSubmitting}
      />

      <DaySelectDialog
        open={daySelectDialogOpen}
        onOpenChange={setDaySelectDialogOpen}
        days={days}
        onConfirm={handleMark}
        memberCount={selectedMemberIds.size}
        isSubmitting={isSubmitting}
      />

      <CreateMemberDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onCreatedMember={handleCreatedMember}
      />
    </>
  );
}

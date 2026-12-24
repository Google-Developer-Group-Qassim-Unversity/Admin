import type { EventDay, Member } from "@/lib/api-types";

export type Tab = "mark" | "remove" | "backfill";

export const DISPLAY_LIMIT = 50;

export interface MemberSelectionTabProps {
  isLoading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  availableMembers: Member[];
  totalAvailable: number;
  selectedMembers: Member[];
  onAdd: (id: number) => void;
  onRemove: (id: number) => void;
  onClearAll: () => void;
  days: EventDay[];
  selectedDay: string;
  onDayChange: (day: string) => void;
  isRemoveMode?: boolean;
  onCreateMember?: () => void;
  /** Buttons that pick many people at once, above the lists. */
  shortcuts?: React.ReactNode;
}

export interface DaySelectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  days: EventDay[];
  onConfirm: (eventDayIds: string[]) => void;
  memberCount: number;
  isSubmitting: boolean;
}

export interface ConfirmDialogState {
  open: boolean;
  title: string;
  description: string;
  items: string[];
  onConfirm: () => Promise<void>;
}

export interface BackfillSummary {
  created_count: number;
  existing_count: number;
  marked_count: number;
  already_attended_count: number;
  attendance_date: string;
}

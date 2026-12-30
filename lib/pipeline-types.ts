/** The events pipeline's API shapes, aliased from `lib/api/schema.generated.ts`. */

import type { components } from "@/lib/api/schema.generated";
import type { EventLevel, EventStatus, LocationType, MeetingUrlVisibility } from "@/lib/api-types";

type Schema<K extends keyof components["schemas"]> = components["schemas"][K];

export type PipelineTeam = Schema<"PipelineTeam">;
export type PipelineDepartment = Schema<"PipelineDepartment">;
export type PipelineTeamEntry = Schema<"PipelineTeamEntry">;
export type ActingDepartment = Schema<"ActingDepartment">;
export type PipelineMe = Schema<"PipelineMeResponse">;

export type CalendarDayStatus = "locked" | "banned" | "open" | "held" | "booked" | "published";
export type CalendarDayRequest = Schema<"CalendarDayRequest">;
export type CalendarDay = Omit<Required<Schema<"CalendarDayResponse">>, "status" | "requests"> & {
  status: CalendarDayStatus;
  requests?: CalendarDayRequest[];
};
export type PipelineCalendar = Omit<Schema<"CalendarResponse">, "days"> & {
  days: CalendarDay[];
};

export type EventRequestStage = Schema<"EventRequestStage">;
export type DayMode = "on_site" | "online";
export type EventType = Schema<"EventRequestType">;
export type Audience = Schema<"EventRequestAudience">;
export type Registration = Schema<"EventRequestRegistration">;
export type LocationScope = Schema<"EventRequestLocationScope">;

export const EVENT_TYPES: EventType[] = ["course", "bootcamp", "meetup", "workshop", "competition"];
// "none" stays in the type so older requests still render, but is no longer offered.
export const AUDIENCES: Audience[] = ["male", "female", "mixed"];
export const REGISTRATIONS: Registration[] = ["acceptance", "open", "none"];
export const LOCATION_SCOPES: LocationScope[] = ["inside", "outside"];

export type EventDetails = Required<Schema<"EventDetails">>;
export type UpdateDetailsInput = Schema<"UpdateDetailsRequest">;
export type EventRequestSummary = Schema<"EventRequestSummary">;
export type TaskState = Schema<"TaskState">;
export type TaskStatus = Schema<"EventRequestTaskStatus">;

export type TeamAction = "reopen" | "notify" | "none";

export interface FieldDiff {
  field: string;
  from: unknown;
  to: unknown;
}

export interface TaskChange {
  reason: string;
  at: string;
  actor: PersonRef | null;
  changes: FieldDiff[];
  action: TeamAction;
}

export type TaskExtra = Required<Schema<"TaskExtra">>;

export type RequestTask = Omit<
  Required<Schema<"TaskResponse">>,
  "reopened_at" | "last_change" | "extras"
> & {
  reopened_at?: string | null;
  last_change?: TaskChange | null;
  extras?: TaskExtra[];
};

export type KpiState = Schema<"KpiItem">["state"];
export type KpiKind = Schema<"KpiItem">["kind"];
export type KpiItem = Schema<"KpiItem">;
export type KpiTeam = Schema<"KpiTeam">;
export type RequestKpi = Schema<"RequestKpi">;

export type MonthlyTargetRow = Schema<"TargetRow">;
export type MonthlyTargets = Required<Schema<"MonthlyTargetsResponse">>;
export type PersonRef = Schema<"PersonRef">;

export type HistoryAction = Schema<"PipelineHistoryAction">;
export type HistoryItem = Schema<"HistoryItem">;

export interface DesignBrief {
  design_type?: "poster" | "slides" | "posts" | "reports" | "prints" | "other";
  design_type_other?: string | null;
  size?: "square" | "landscape" | "portrait" | "other" | null;
  size_other?: string | null;
  idea?: string;
  file_type?: "png" | "jpeg" | "pdf" | "powerpoint" | "other" | null;
  file_type_other?: string | null;
  content_status?: "final" | "needs_wording";
  content?: string;
  instructions?: string | null;
  image_links?: string[];
  reference_links?: string[];
}

export interface LogisticsBrief {
  meet_link_by_logistics?: boolean | null;
  venue?: string | null;
  room?: string | null;
  services?: ("sponsorship" | "organizing" | "volunteers")[];
  venue_needs?: ("devices" | "internet" | "audio")[];
  buses_needed?: boolean | null;
  notes?: string | null;
}

/** Mirrors `LogisticsDeliverableV1` in Backend/app/services/event_deliverables.py: the event as Logistics booked it. */
export interface LogisticsConfirmation {
  /** The event's days. `start_date` and `end_date` are the first and last of them. */
  dates: string[] | null;
  start_date: string | null;
  end_date: string | null;
  day_modes: Record<string, DayMode> | null;
  daily_start_time: string | null;
  daily_end_time: string | null;
  venue: string | null;
  room: string | null;
  meet_link: string | null;
  /** Set when the link was generated on the club's calendar: that calendar event. */
  meet_event_id: string | null;
  event_type: EventType | null;
  description: string | null;
  /** Why the confirmed event differs from the requested one; required once anything does. */
  change_reason: string | null;
}

/**
 * Mirrors `MediaPlatform` in Backend/app/services/event_deliverables.py; `other` is named in `other_platform`.
 * `whatsapp_telegram` is the club's two channels, posted together, and is required to finish.
 */
export type MediaPlatform = "whatsapp_telegram" | "x" | "instagram" | "tiktok" | "other";
export const MEDIA_PLATFORMS: MediaPlatform[] = ["whatsapp_telegram", "x", "instagram", "tiktok", "other"];

/** Mirrors `MediaDeliverableV1`: where Media shared the event. WhatsApp + Telegram is required, the rest optional. */
export interface MediaShares {
  platforms: MediaPlatform[];
  other_platform: string | null;
  /** The post's link on each ticked platform that has one. */
  links: Partial<Record<MediaPlatform, string>>;
}

/** The confirmation's fields Logistics can confirm differently (`CONFIRMED_FIELDS` in the backend). */
export type ConfirmedField =
  | "start_date"
  | "end_date"
  | "dates"
  | "day_modes"
  | "daily_start_time"
  | "daily_end_time"
  | "venue"
  | "room"
  | "event_type"
  | "description";

/** Mirrors `VENUES` in Backend/app/services/event_briefs.py - the old Logistics form's list. */
export const VENUES = [
  "مسرح شطر الطلاب (180)",
  "مسرح شطر الطالبات",
  "التيك فالي (60)",
  "قاعة بكلية البنات",
  "قاعة بكلية العيال",
  "القاعة المتوسطة بالمؤتمرات (700)",
  "القاعة الكبرى بالمؤتمرات (2200)",
  "قاعة المعرفة كلية الطلاب",
  "معمل الامن السيبراني",
  "بيت الثقافة",
];

export type RequestEvent = Omit<
  Schema<"RequestEvent">,
  "status" | "location_type" | "level" | "meeting_url_visibility"
> & {
  status: EventStatus;
  location_type: LocationType;
  level: EventLevel;
  meeting_url_visibility: MeetingUrlVisibility;
};

export type EventSettingsInput = Schema<"EventSettingsRequest">;

export type EventRequestDetail = Omit<
  Required<Schema<"EventRequestDetail">>,
  "details" | "event" | "tasks" | "kpi"
> & {
  details: EventDetails;
  event: RequestEvent | null;
  tasks: RequestTask[];
  kpi?: RequestKpi | null;
};

export type InboxItem = Schema<"InboxItem">;

export interface RequestListParams {
  /** Only these departments; the caller must request for each. */
  departmentIds?: number[];
  stage?: EventRequestStage;
  /** `active`: still moving. `past`: published or cancelled. */
  state?: "active" | "past";
  /** A team's desk: what reached that team, from any department. */
  team?: PipelineTeam;
  /** With `team`: only the team's parts in these states. */
  teamStatuses?: Exclude<TaskStatus, "brief">[];
  page?: number;
  pageSize?: number;
}

export type PaginatedRequests = Schema<"PaginatedEventRequests">;
export type NotificationKind = Schema<"PipelineNotificationKind">;

export type AmendRequestInput = Omit<Schema<"AmendRequest">, "reason" | "team_actions"> & {
  team_actions?: Partial<Record<PipelineTeam, TeamAction>>;
  reason: string;
};

/** The numbers the pipeline's rules run on, for copy that states them. */
export type PipelineRules = Schema<"PipelineRules">;
export type BookingException = Schema<"BookingExceptionResponse">;
export type AskExceptionInput = Schema<"AskExceptionRequest">;

export type BumpOutcome = Schema<"BumpOutcome">;
export type PipelineOverlaps = Schema<"OverlapResponse">;
export type PipelineNotification = Schema<"NotificationItem">;

/** `mine`: the caller's own departments and teams. `club`: everything they can see (only wider for a super admin). */
export type NotificationScope = "mine" | "club";

export type PaginatedNotifications = Schema<"PaginatedNotifications">;

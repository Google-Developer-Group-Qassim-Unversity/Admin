/** API types for Score Tracker Admin, aliased from `lib/api/schema.generated.ts`. */

import type { components } from "@/lib/api/schema.generated";

type Schema<K extends keyof components["schemas"]> = components["schemas"][K];

// =============================================================================
// Events
// =============================================================================

export type LocationType = Schema<"EventsLocationType">;
export type EventStatus = Schema<"Events_model">["status"];
export type EventPhase = NonNullable<Schema<"Events_model">["phase"]>;
export type RegistrationStatus = NonNullable<Schema<"EventsWithContentLinks_model">["registration_status"]>;
export type EffectiveRegistrationStatus = Schema<"EventsWithContentLinks_model">["effective_registration_status"];
export type MeetingUrlVisibility = Schema<"Events_model">["meeting_url_visibility"];

/** How much prior knowledge an event assumes. Shown on the member app's event cards. */
export const EVENT_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type EventLevel = NonNullable<Schema<"Events_model">["level"]>;

export type ContentLinkKind = Schema<"EventsContentLinkKind">;
export type EventContentLink = Omit<Schema<"EventContentLink_model">, "id"> & { id: string };
export type CreateContentLinkPayload = Omit<Schema<"CreateEventContentLink_model">, "published"> & {
  published?: boolean;
};
export type UpdateContentLinkPayload = Schema<"UpdateEventContentLink_model">;

export type DriveRecordingCandidate = Schema<"DriveRecordingCandidate_model">;
export type DriveRecordingState = Schema<"DriveRecordingCandidatesResponse">["state"];
export type DriveRecordingCandidatesResponse = Schema<"DriveRecordingCandidatesResponse">;
export type MakeRecordingCandidatePublicResponse = Schema<"DriveFileMakePublicResponse_model">;
export type DriveStorageQuotaResponse = Schema<"DriveStorageQuotaResponse_model">;

type EventBase = Omit<
  Schema<"EventsWithContentLinks_model">,
  "id" | "description" | "level" | "image_url" | "meeting_url" | "is_official" | "created_at" | "content_links" | "effective_registration_status" | "is_registration_open" | "meeting_url_visibility"
>;

export type Event = EventBase & {
  id: number;
  description: string | null;
  level: EventLevel;
  image_url: string | null;
  meeting_url: string | null;
  meeting_url_visibility?: MeetingUrlVisibility;
  is_official: boolean | number;
  created_at: string;
  content_links?: EventContentLink[];
  effective_registration_status?: EffectiveRegistrationStatus;
  is_registration_open?: boolean;
  /** Distinct members who attended any day of the event (set on paginated admin list). */
  attendance_count?: number;
};

/** One day of an event, in order. An event can skip dates, so never count days from its start and end. */
export type EventDay = Schema<"EventDay_model">;

export type EventApiPayload = Omit<
  Schema<"Events_model">,
  "id" | "description" | "image_url" | "is_official" | "meeting_url" | "meeting_url_visibility" | "semester_id" | "days"
> & {
  id: number;
  description: string | null;
  image_url: string | null;
  is_official: number;
  meeting_url?: string | null;
  meeting_url_visibility?: MeetingUrlVisibility;
  semester_id?: string | null;
};

export type CreateEventPayload = Omit<Schema<"createEvent_model">, "event"> & {
  event: Omit<EventApiPayload, "created_at" | "id"> & { id: number | null };
};

export type UpdateEventStatusPayload = Schema<"UpdateEventStatus_model">;
export type UpdateEventRegistrationPayload = Schema<"UpdateEventRegistration_model">;
export type EventAction = Schema<"event_actions_model">;
export type EventRolePoints = Schema<"EventRolePoints">;
export type EventPoints = Schema<"EventPointsResponse">;
export type UpdateEventPoints = Schema<"UpdateEventPoints">;

export type UpdateEventPayload = Omit<Schema<"UpdateEventModel">, "event" | "actions"> & {
  event: EventApiPayload;
  actions: [EventAction, EventAction];
};

export type EventPerson = Schema<"EventPerson_model">;

export type EventDetails = Omit<
  Required<Schema<"EventDetailsModel">>,
  "event" | "form" | "actions" | "content_links"
> & {
  event: EventApiPayload;
  form?: Form | null;
  actions: [EventAction, EventAction];
  content_links: EventContentLink[];
};

export type EventHistoryAction = Schema<"EventHistoryAction">;
export type EventHistory = Schema<"EventHistoryResponse">;

// =============================================================================
// Uploads & Errors
// =============================================================================

export type UploadResponse = Schema<"UploadResponse">;

export type ApiValidationError = Schema<"HTTPValidationError">;

export interface ApiError {
  message: string;
  status: number;
  /** The backend's machine-readable `code` (its KnownHttpException), when the body carried one. */
  code?: string;
  isValidationError?: boolean;
  isServerError?: boolean;
  isNotFound?: boolean;
}

// =============================================================================
// Forms
// =============================================================================

export type FormType = Schema<"FormType">;

export type Form = Omit<
  Required<Schema<"Form_model">>,
  "id" | "registration_status" | "effective_registration_status" | "is_registration_open"
> & {
  id: number;
  google_form_schema?: JSON;
  registration_status?: RegistrationStatus | null;
  effective_registration_status?: EffectiveRegistrationStatus;
  is_registration_open?: boolean;
};

export type CreateFormPayload = Omit<Schema<"Form_model">, "id" | "granted_emails" | "effective_registration_status" | "is_registration_open"> & {
  google_form_schema?: JSON;
};

export type UpdateFormPayload = Omit<
  Required<Pick<Schema<"Form_model">, "event_id" | "form_type" | "google_form_id" | "google_watch_id" | "google_responders_url" | "admin_google_email">>,
  never
> & {
  google_form_schema?: JSON;
};

export type AttachFormPayload = Schema<"AttachFormRequest">;

// Loosely typed - structurally compatible with lib/googl-parser.ts's FormSchema/FormItem,
// which only reads title/questionItem.question.questionId off of each item.
export interface GoogleFormSchema {
  formId?: string;
  info?: { title?: string; documentTitle?: string; [key: string]: unknown };
  items?: Array<{
    title?: string;
    questionItem?: {
      question?: {
        questionId?: string;
        choiceQuestion?: { type?: string; options?: Array<{ value?: string }> };
        textQuestion?: Record<string, unknown>;
      };
    };
    [key: string]: unknown;
  }>;
  responderUri?: string;
  [key: string]: unknown;
}

// Client-side Google Form data (camelCase mapping of Form)
export interface GoogleFormData {
  id?: number;
  formType: FormType;
  googleFormId: string | null;
  googleWatchId?: string | null;
  googleRespondersUrl?: string | null;
  adminGoogleEmail?: string | null;
  grantedEmails: string[];
  registrationStatus?: RegistrationStatus | null;
  effectiveRegistrationStatus?: EffectiveRegistrationStatus;
  isRegistrationOpen?: boolean;
}

// =============================================================================
// Members & Submissions
// =============================================================================

export type Gender = Schema<"MembersGender">;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export type MemberStats = Schema<"MemberStats_model">;

export interface MembersPageParams {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: string;
  order?: "asc" | "desc";
}

export interface EventsPageParams {
  page: number;
  pageSize: number;
  semester?: string;
  status?: EventStatus;
  phase?: EventPhase;
  registrationStatus?: EffectiveRegistrationStatus;
  search?: string;
  excludeCustom?: boolean;
}

export type Member = Omit<
  Schema<"MemberWithActivity_model">,
  "id" | "phone_number" | "uni_id" | "uni_level" | "uni_college" | "created_at" | "updated_at" | "is_authenticated"
> & {
  id: number;
  phone_number: string;
  uni_id: string | null;
  uni_level: number | null;
  uni_college: string | null;
  is_authenticated: boolean | number | null;
  created_at?: string;
  updated_at?: string;
};

export type SubmissionType = Schema<"Get_Submission_model">["submission_type"];

export type Submission = Omit<
  Schema<"Get_Submission_model">,
  "member" | "google_submission_value" | "google_form_id"
> & {
  member: Member;
  google_submission_value: string;
  google_form_id: string;
};

export type ApplicantDepartment = Schema<"ApplicantDepartment_model">;
export type SubmissionRecommendation = Schema<"SubmissionRecommendation_model">;
export type EventRecommendation = Schema<"EventRecommendationResponse">;
export type CreateEventRecommendationPayload = Schema<"CreateRecommendationRequest">;

export type AcceptSubmissionPayload = Schema<"submission_accept_model">;

// =============================================================================
// Actions and Departments
// =============================================================================

export type ActionType = Schema<"Action_model">["action_type"];
export type Action = Schema<"Action_model"> & {
  action_description?: string;
};
export type ActionWithUsage = Schema<"ActionWithUsage_model">;
export type CreateActionPayload = Schema<"CreateAction_model">;
export type UpdateActionPayload = Schema<"UpdateAction_model">;
export type MonthlyBestMember = Schema<"Member_points_model">;
export type DepartmentPointsTotals = Schema<"Response_department_points_model">;
export type DepartmentPointsHistory = Schema<"Department_points_history_model">;
export type MonthlyBestDepartment = Schema<"Department_points_model">;
export type MonthlyBestEntry = Schema<"MonthlyBestEntry_model">;
export type MonthlyBestResponse = Schema<"MonthlyBestResponse_model">;
export type Magazine = Schema<"MagazineResponse">;
export type MagazineFile = Schema<"MagazineFileResponse">;
export type CreateMagazinePayload = Schema<"CreateMagazineRequest">;
export type UpdateMagazinePayload = Schema<"UpdateMagazineRequest">;

// Project gallery
export type AdminProject = Schema<"AdminProject">;
export type AdminProjectRow = Schema<"AdminProjectRow">;
export type AdminProjectList = Schema<"AdminProjectList">;
export type ProjectStatus = Schema<"ProjectStatus">;
export type ProjectEventRow = Schema<"ProjectEventRow">;
export type ProjectStats = Schema<"ProjectStats">;

export type PointRequest = Schema<"PointRequestResponse">;
export type PointRequestStatus = PointRequest["status"];
export type CreatePointRequestPayload = Schema<"CreatePointRequestBody">;
export type ReviewPointRequestPayload = Schema<"ReviewPointRequestBody">;
export type ReorderActionsPayload = Schema<"ReorderActions_model">;
export type ActionsResponse = Omit<
  Schema<"Categorized_action">,
  "composite_actions" | "department_actions" | "member_actions" | "custom_actions"
> & {
  composite_actions: Action[][];
  department_actions: Action[];
  member_actions: Action[];
  custom_actions: Action[];
};

/** Grouped actions for the reason selector in custom points UI */
export interface GroupedActions {
  department: Action[];
  member: Action[];
  bonus: Action[];
}

export type Department = Omit<Schema<"Department_model">, "id"> & { id: number };

// =============================================================================
// Member Management (Manual & Batch Create)
// =============================================================================

export type ManualMemberCreateRequest = Schema<"ManualMemberCreateModel">;
export type CreatedMemberResponse = Omit<Schema<"CreatedMemberModel">, "member"> & {
  member: Member;
};
export type BatchCreateMemberItem = Schema<"BatchCreateMemberItem">;
export type BatchCreateMembersRequest = Schema<"BatchCreateMembersRequest">;
export type BatchCreateMembersResponse = Omit<Schema<"BatchCreateMembersResponse">, "members"> & {
  members: Member[];
};

// =============================================================================
// First-Class Bonuses (standalone and event-attached)
// =============================================================================

export type PointRowType = Schema<"BonusGrantResponse">["recipient_type"];
export type BonusGrant = Required<Schema<"BonusGrantResponse">>;
export type BonusGrantInput = Omit<Schema<"BonusGrantInput">, "points_override"> & {
  points_override?: boolean;
};
export type BonusSummary = Omit<Required<Schema<"BonusSummaryResponse">>, "grants"> & {
  grants: BonusGrant[];
};
export type BonusDetail = Omit<Required<Schema<"BonusDetailResponse">>, "grants"> & {
  grants: BonusGrant[];
};
export type EventBonusDetail = Omit<Required<Schema<"EventBonusResponse">>, "grants"> & {
  grants: BonusGrant[];
};
export type CreateBonusPayload = Omit<Schema<"CreateBonusRequest">, "is_public" | "grants"> & {
  is_public: boolean;
  grants: BonusGrantInput[];
};
export type UpdateBonusPayload = Omit<Schema<"UpdateBonusRequest">, "grants"> & {
  grants?: BonusGrantInput[];
};
export type UpsertEventBonusPayload = {
  grants: BonusGrantInput[];
};

// =============================================================================
// Attendance
// =============================================================================

export type AttendanceRecord = Omit<Schema<"AttendanceRecord_model">, "Member"> & {
  Member: Member;
};

export type AttendanceResponse = Omit<Schema<"EventAttendanceResponse">, "attendance"> & {
  attendance: AttendanceRecord[];
};

/** Which shape of attendance to ask for. "me" is the caller's own record. */
export type AttendanceType = "count" | "detailed" | "me";

export type ScanAttendanceResponse = Schema<"ScanAttendanceResponse">;

export type CertificateLanguage = Schema<"CertificateLanguage">;
export type CertificateMember = Schema<"SimpleMember">;
export type CertificateSimpleEvent = Schema<"SimpleEvent">;
export type ManualCertificateMember = Schema<"ManualCertificateMember">;
export type ManualCertificateRequest = Omit<Schema<"ManualCertificateRequest">, "language" | "provider"> & {
  language: CertificateLanguage;
  provider?: Schema<"EmailProvider">;
};
export type ManualCertificateResponse = Schema<"EmailJobResponse">;
export type SendCertificatesResponse = Schema<"EmailJobResponse">;
export type CertificateEligibleCount = Schema<"CertificateEligibleCountResponse">;

// =============================================================================
// Backfill Attendance
// =============================================================================

export interface BackfillMember {
  name: string;
  email: string;
  phone_number: string;
  uni_id?: string | null;
  gender: Gender;
  uni_level: number;
  uni_college: string;
}

export type BackfillResponse = Schema<"BackfillAttendanceResponse">;
export type EventFeedbackItem = Schema<"EventFeedbackItemResponse">;
export type EventFeedbackSummary = Schema<"EventFeedbackSummaryResponse">;

// =============================================================================
// Acceptance, Custom, Blast & Direct Emails
// =============================================================================

export type AcceptanceBlastResponse = Required<Schema<"AcceptanceQueuedResponse">>;
export type TestAcceptanceBlastResponse = Schema<"EmailTestResponse">;

export type EmailAttachmentInfo = Omit<Schema<"AttachmentUploadResponse">, "filename" | "content_type" | "size"> & {
  filename: string;
  content_type: string;
  size?: number;
};

export type CustomEmailRequest = Omit<Schema<"CustomEmailRequest">, "attachments" | "language"> & {
  attachments: EmailAttachmentInfo[];
  language: CertificateLanguage;
};
export type CustomEmailTestRequest = Omit<Schema<"CustomEmailTestRequest">, "attachments" | "language"> & {
  attachments: EmailAttachmentInfo[];
  language: CertificateLanguage;
};
export type CustomEmailResponse = Schema<"EmailJobResponse">;
export type CustomEmailTestResponse = Schema<"EmailTestResponse">;

export type BlastOrderBy = Schema<"BlastSendRequest">["order_by"];
export type BlastGuaranteedRecipientInput = Schema<"BlastGuaranteedRecipient">;
export type BlastSendRequest = Omit<
  Schema<"BlastSendRequest">,
  "order_by" | "guaranteed_recipients" | "attachments" | "provider"
> & {
  order_by: BlastOrderBy;
  guaranteed_recipients: BlastGuaranteedRecipientInput[];
  attachments: EmailAttachmentInfo[];
  provider?: Schema<"EmailProvider">;
};
export type BlastSendResponse = Schema<"BlastQueuedResponse">;
export type BlastTestRequest = Omit<Schema<"BlastTestRequest">, "attachments" | "provider"> & {
  attachments: EmailAttachmentInfo[];
  provider?: Schema<"EmailProvider">;
};
export type BlastTestResponse = Schema<"EmailTestResponse">;
export type BlastEligibleCountResponse = Required<Schema<"BlastEligibleCountResponse">>;

export type DirectEmailRequest = Omit<Schema<"DirectEmailRequest">, "attachments" | "provider"> & {
  attachments: EmailAttachmentInfo[];
  provider?: Schema<"EmailProvider">;
};
export type DirectEmailResponse = Schema<"EmailJobResponse">;

// =============================================================================
// Email Jobs & Sends Outbox
// =============================================================================

export type EmailJobStatus = Schema<"EmailJobsStatus">;
export type EmailJobType = Schema<"EmailJobsType">;
export type EmailJobModel = Required<Schema<"EmailJobModel">>;

export type SendKind = Schema<"Send">["kind"];

/** What the outbox can filter by. `certificate` covers event and manual certificates. */
export type SendKindFilter =
  | "campaign"
  | "certificate"
  | "acceptance"
  | "event-message"
  | "direct"
  | "team-notification";

export type Send = Schema<"Send">;
export type SendsPage = Schema<"SendsPage">;

/** Omitted `kind` means everything except team notifications. `member_id` / `email`: sends that included that person. */
export interface SendsFilters {
  kind?: SendKindFilter;
  member_id?: number;
  email?: string;
}

export type SendRecipient = Schema<"SendRecipient">;
export type SendFailure = Schema<"SendFailure">;
export type SendContent = Schema<"SendContent">;
export type SendDetail = Schema<"SendDetail">;
export type CertificateSample = Schema<"CertificateSample">;

export type EmailDashboardStats = Omit<Schema<"DashboardStats">, "addresses"> & {
  addresses: Record<string, { usage: number }>;
};

// =============================================================================
// Semesters & Deletion Impact
// =============================================================================

export type SemesterTerm = Schema<"SemesterTerm">;
export type Semester = Schema<"Semester_model">;
export type SemesterInput = Schema<"SemesterInput_model">;
export type EventDeletionImpact = Schema<"EventDeletionImpact">;
export type DeletionResourcePage = Schema<"DeletionResourcePage">;

// =============================================================================
// Google Forms OAuth (Admin Settings)
// =============================================================================

export type GoogleFormsAuthSource = Schema<"GoogleFormsAuthStatusResponse">["source"];
export type GoogleFormsAuthStatus = Required<Schema<"GoogleFormsAuthStatusResponse">>;
export type GoogleFormsAuthStartResponse = Schema<"GoogleFormsAuthStartResponse">;

/** Whether the club has a project gallery at all, here and on the website. */
export interface ProjectGallerySwitch {
  enabled: boolean;
}

/** The emails that ask members to connect a personal account before their university email ends. */
export interface ExpiryReminder {
  enabled: boolean;
  changed_at: string | null;
  /** How many members would get one today; null when it couldn't be counted. */
  reach: number | null;
}

// API Types for Score Tracker Admin

// Event types
export type LocationType = "online" | "on-site" | "none" | "hidden";

// Event lifecycle & registration types (orthogonal axes, mirrored from Backend/app/routers/models.py)
//  - EventStatus: human publication / cancellation intent ("draft" | "published" | "cancelled")
//  - EventPhase: derived server-side from Riyadh wall-clock vs start/end ("upcoming" | "live" | "ended")
//  - RegistrationStatus: stored on form ("not_open" | "open" | "closed")
//  - EffectiveRegistrationStatus: derived server-side ("none" | "not_open" | "open" | "closed")
export type EventStatus = "draft" | "published" | "cancelled";
export type EventPhase = "upcoming" | "live" | "ended";
export type RegistrationStatus = "not_open" | "open" | "closed";
export type EffectiveRegistrationStatus = "none" | "not_open" | "open" | "closed";
export type MeetingUrlVisibility = "public" | "accepted" | "hidden";

/** How much prior knowledge an event assumes. Shown on the member app's event cards. */
export const EVENT_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type EventLevel = (typeof EVENT_LEVELS)[number];

export interface Event {
  id: number;
  name: string;
  description: string | null;
  location_type: LocationType;
  location: string;
  start_datetime: string;
  end_datetime: string;
  status: EventStatus;
  level: EventLevel;
  image_url: string | null;
  /** Join link for remote events. Set from the "Publish & Registration" tab. */
  meeting_url: string | null;
  /** Who can see the join link on the website and iOS app. */
  meeting_url_visibility?: MeetingUrlVisibility;
  is_official: boolean;
  created_at: string;
  published_at?: string | null;
  cancelled_at?: string | null;
  /** Derived server-side from Riyadh clock against start/end. */
  phase?: EventPhase | null;
  /** UUID of the semester the event counts toward. */
  semester_id?: string | null;
  /** Published content links, attached server-side on the detail payloads. */
  content_links?: EventContentLink[];
  /**
   * Set on the detail while an events-pipeline request still holds this draft (GDG-56): it is set up
   * and published from that request, and the Events page only reads it until then.
   */
  in_pipeline_request_id?: string | null;
  /**
   * Set on the detail for any event created by the events pipeline (draft or published): lets staff
   * jump back to the request and shows that edits here sync to the pipeline calendar, Notion and teams.
   */
  pipeline_request_id?: string | null;
  /** Lean registration metadata attached on list and detail payloads. */
  form_id?: number | null;
  form_type?: FormType | null;
  registration_status?: RegistrationStatus | null;
  effective_registration_status?: EffectiveRegistrationStatus;
  is_registration_open?: boolean;
  google_responders_url?: string | null;
  /** Set on the paginated admin list - null when the event has no department */
  department_id?: number | null;
  department_name?: string | null;
  department_ar_name?: string | null;
  /** Distinct members who attended any day of the event */
  attendance_count?: number;
}

// A link to event content (slides, recordings) the admin pasted in. The label
// is what members see on the website - the Drive filename behind the URL is not.
export type ContentLinkKind = "slides" | "recording" | "other";

export interface EventContentLink {
  id: string;
  label: string;
  url: string;
  kind: ContentLinkKind;
  published: boolean;
  created_at: string | null;
  drive_file_id?: string | null;
}

export interface CreateContentLinkPayload {
  label: string;
  url: string;
  kind: ContentLinkKind;
  // A manually pasted link goes live at once (Phase 1 has no approval gating).
  published?: boolean;
  drive_file_id?: string | null;
}

export interface DriveRecordingCandidate {
  file_id: string;
  web_view_link: string;
  is_public: boolean;
  name: string;
  created_time: string | null;
}

export type DriveRecordingState = 'processing' | 'ready' | 'absent';

export interface DriveRecordingCandidatesResponse {
  state: DriveRecordingState;
  candidates: DriveRecordingCandidate[];
}

export interface MakeRecordingCandidatePublicResponse {
  file_id: string;
  is_public: boolean;
}

export interface DriveStorageQuotaResponse {
  configured: boolean;
  usage: number | null;
  limit: number | null;
  usage_in_drive: number | null;
  usage_in_drive_trash: number | null;
  usage_percentage: number | null;
}

export interface UpdateContentLinkPayload {
  label?: string;
  url?: string;
  kind?: ContentLinkKind;
  published?: boolean;
}

export interface CreateEventPayload {
  event: Omit<EventApiPayload, 'created_at' | 'id'> & { id: number | null };
  form_type: FormType;
  department_action_id: number;
  member_action_id: number;
  department_id: number;
  registration_status?: RegistrationStatus | null;
}

export interface UpdateEventStatusPayload {
  status: EventStatus;
  open_registration?: boolean;
}

export interface UpdateEventRegistrationPayload {
  registration_status: RegistrationStatus;
}

// Action info used in event details and update payloads
// First action is always for department, second is for members
export interface EventAction {
  action_id: number;
  ar_action_name: string;
  department_id: number;
  department_ar_name: string;
}

// Event with is_official as number (0 or 1) for API compatibility
export interface EventApiPayload {
  id: number;
  name: string;
  description: string | null;
  location_type: LocationType;
  location: string;
  start_datetime: string;
  end_datetime: string;
  status: EventStatus;
  /** Beginner when left out on create; an update without it keeps the event's level. */
  level?: EventLevel;
  image_url: string | null;
  is_official: number;
  created_at?: string;
  published_at?: string | null;
  cancelled_at?: string | null;
  phase?: EventPhase | null;
}

export interface EventRolePoints {
  default_points: number;
  adjustment: number;
  points_per_award: number;
  award_count: number;
  event_total: number;
}

export interface EventPoints {
  student: EventRolePoints;
  department: EventRolePoints;
  department_id: number;
}

export interface UpdateEventPoints {
  student_adjustment: number;
  department_adjustment: number;
}

export interface UpdateEventPayload {
  event: EventApiPayload;
  attendance_points?: number;
  actions: [EventAction, EventAction]; // [department_action, member_action]
}

// A member named on an event (who is responsible for it, who created it)
export interface EventPerson {
  member_id: number;
  name: string;
}

// Extended event details returned from GET /events/{id}/details
export interface EventDetails {
  event: EventApiPayload;
  form?: Form | null;
  attendance_points: number | null;
  actions: [EventAction, EventAction]; // [department_action, member_action]
  // Null on events created before these were recorded. For a pipeline event the
  // responsible member is the requester and created_by whoever published it.
  responsible: EventPerson | null;
  created_by: EventPerson | null;
  // Admin view: every content link, published or not. The leaderboard-facing
  // payloads carry published rows only.
  content_links: EventContentLink[];
}

/** Mirrors `EventHistoryAction` in Backend/app/DB/schema.py. */
export type EventHistoryAction =
  | "created"
  | "edited"
  | "status_changed"
  | "registration_changed"
  | "meeting_url_changed"
  | "content_link_changed"
  | "deleted"
  | "attendance_marked"
  | "attendance_scanned"
  | "attendance_backfilled"
  | "attendance_removed"
  | "submissions_reviewed"
  | "form_updated"
  | "form_attached"
  | "form_detached";

// GET /events/{id}/history: who did what to the event from /events, oldest first.
export interface EventHistory {
  items: {
    action: EventHistoryAction;
    at: string;
    actor: EventPerson | null;
    /** An edit lists each changed field as `[before, after]`. */
    details: Record<string, unknown> | null;
  }[];
  /** The pipeline request that published the event; its history has the steps before. */
  pipeline_request_id: string | null;
}

// Upload types
export interface UploadResponse {
  url: string;
}

// API Error types
export interface ApiValidationError {
  detail: Array<{
    loc: (string | number)[];
    msg: string;
    type: string;
  }>;
}

export interface ApiError {
  message: string;
  status: number;
  /** The backend's machine-readable `code` (its KnownHttpException), when the body carried one. */
  code?: string;
  isValidationError?: boolean;
  isServerError?: boolean;
  isNotFound?: boolean;
}

// Response wrapper for consistent error handling
export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };

// Form types
export type FormType = "google" | "none" | "registration";

export interface Form {
  id: number;
  event_id: number;
  form_type: FormType;
  google_form_id: string | null;
  google_watch_id: string | null;
  google_responders_url: string | null;
  admin_google_email: string | null;
  granted_emails: string[];
  google_form_schema?: JSON;
  registration_status?: RegistrationStatus | null;
  effective_registration_status?: EffectiveRegistrationStatus;
  is_registration_open?: boolean;
}

export interface CreateFormPayload {
  event_id: number;
  form_type: FormType;
  google_form_id?: string | null;
  google_watch_id?: string | null;
  google_responders_url?: string | null;
  admin_google_email?: string | null;
  google_form_schema?: JSON;
}

export interface UpdateFormPayload {
  event_id: number;
  form_type: FormType;
  google_form_id: string | null;
  google_watch_id: string | null;
  google_responders_url: string | null;
  admin_google_email: string | null;
  google_form_schema?: JSON;
}

export interface AttachFormPayload {
  admin_google_email: string;
}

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
// Submissions
// =============================================================================

export type Gender = "Male" | "Female";

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface MemberStats {
  total: number;
  authenticated: number;
  manual: number;
  male: number;
  female: number;
}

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

export interface Member {
  id: number;
  name: string;
  email: string;
  phone_number: string;
  uni_id: string | null;
  clerk_user_id?: string | null;
  gender: Gender;
  uni_level: number | null;
  uni_college: string | null;
  is_authenticated: number;
  created_at?: string;
  updated_at?: string;
  last_activity?: string | null;
}

/**
 * - "none": submission complete, no questions to fill
 * - "google": a Google Form is attached; answers are in `google_submission_value`
 * - "partial": intermediate state while user is filling; can be ignored for now
 */
export type SubmissionType = "none" | "partial" | "google";

export interface Submission {
  member: Member;
  submission_id: number;
  submitted_at: string;
  form_type: FormType;
  submission_type: SubmissionType;
  is_accepted: boolean;
  is_invited: boolean;
  google_submission_value: string;
  event_id: number;
  form_id: number;
  google_form_id: string;
}

export interface AcceptSubmissionPayload {
  submission_id: number;
  is_accepted: boolean;
}

// =============================================================================
// Actions and Departments
// =============================================================================

export type ActionType = "composite" | "department" | "member" | "bonus";

export interface Action {
  id: number;
  action_name: string;
  ar_action_name: string;
  action_type: ActionType;
  action_description: string;
  points: number;
}

export interface ActionWithUsage {
  id: number;
  action_name: string;
  ar_action_name: string;
  action_type: ActionType;
  points: number;
  usage_count: number;
  order: number;
  is_hidden: boolean;
}

export interface CreateActionPayload {
  action_name: string;
  ar_action_name: string;
  action_type: ActionType;
  points: number;
}

export interface UpdateActionPayload {
  action_name?: string;
  ar_action_name?: string;
  action_type?: ActionType;
  points?: number;
  is_hidden?: boolean;
}

export interface ReorderActionsPayload {
  action_orders: Array<{ id: number; order: number }>;
}

export interface ActionsResponse {
  composite_actions: Action[][];
  department_actions: Action[];
  member_actions: Action[];
  custom_actions: Action[];
}

/** Grouped actions for the reason selector in custom points UI */
export interface GroupedActions {
  department: Action[];
  member: Action[];
  bonus: Action[];
}

export interface Department {
  id: number;
  name: string;
  ar_name: string;
  type: "administrative" | "practical";
}

// =============================================================================
// Member Management (Manual & Batch Create)
// =============================================================================

export interface ManualMemberCreateRequest {
  name: string;
  email: string;
  phone_number?: string;
  uni_id?: string | null;
  gender: Gender;
}

export interface CreatedMemberResponse {
  member: Member;
  already_exists: boolean;
}

export interface BatchCreateMemberItem {
  name: string;
  email: string;
  phone_number?: string;
  uni_id?: string | null;
  gender: Gender;
  uni_level?: number;
  uni_college?: string;
}

export interface BatchCreateMembersRequest {
  members: BatchCreateMemberItem[];
}

export interface BatchCreateMembersResponse {
  created_count: number;
  existing_count: number;
  failed_count: number;
  members: Member[];
}

// =============================================================================
// First-Class Bonuses (standalone and event-attached)
// =============================================================================

export interface BonusGrant {
  id: string;
  recipient_type: PointRowType;
  points: number;
  source_action_id: number | null;
  label_en: string | null;
  label_ar: string | null;
  member_ids: number[];
  department_ids: number[];
  created_at: string;
}

export interface BonusGrantInput {
  id?: string | null;
  recipient_type: PointRowType;
  points: number;
  source_action_id?: number | null;
  /** With `source_action_id`: keep `points` instead of the action's value. */
  points_override?: boolean;
  label_en?: string | null;
  label_ar?: string | null;
  member_ids?: number[];
  department_ids?: number[];
}

export interface BonusSummary {
  id: string;
  title: string;
  event_id: number | null;
  semester_id: string;
  given_at: string;
  is_public: boolean;
  grant_count: number;
  member_count: number;
  department_count: number;
  created_at: string;
  created_by: number | null;
  grants: BonusGrant[];
}

export interface BonusDetail {
  id: string;
  title: string;
  event_id: number | null;
  semester_id: string;
  given_at: string;
  is_public: boolean;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  grants: BonusGrant[];
}

export interface EventBonusDetail {
  event_id: number;
  event_name: string;
  start_datetime: string;
  end_datetime: string;
  bonus_id: string | null;
  grants: BonusGrant[];
}

export interface CreateBonusPayload {
  title: string;
  given_at: string;
  is_public: boolean;
  event_id?: number | null;
  semester_id?: string | null;
  grants: BonusGrantInput[];
}

export interface UpdateBonusPayload {
  title?: string;
  given_at?: string;
  is_public?: boolean;
  /** A number links the bonus to that event; null unlinks it; left out keeps it. */
  event_id?: number | null;
  semester_id?: string | null;
  grants?: BonusGrantInput[];
}

export interface UpsertEventBonusPayload {
  grants: BonusGrantInput[];
}

// =============================================================================
// Custom Points (Department)
// =============================================================================

/** A single point detail row in a custom event */
export interface CustomPointDetail {
  log_id?: number;
  departments_id: number[];
  points: number;
  action_id: number | null;
  action_name: string | null;
}

/** Response from GET /custom/department/{event_id} */
export interface CustomEventDepartment {
  event_id: number;
  start_datetime: string;
  end_datetime: string;
  event_name: string;
  point_details: CustomPointDetail[];
}

/** Payload for POST /custom/departments */
export interface CreateCustomDepartmentPayload {
  event_id?: number | null;
  start_datetime: string;
  end_datetime: string;
  event_name: string;
  location_type?: LocationType;
  point_deatils: CustomPointDetail[];
}

/** Payload for PUT /custom/department/{log_id} */
export interface UpdateCustomPointDetailPayload {
  log_id: number;
  departments_id: number[];
  points: number;
  action_id: number | null;
  action_name: string | null;
}

/** Custom action from GET /action/custom */
export interface CustomAction {
  id: number;
  action_name: string;
  points: number;
}

export type PointRowType = "department" | "member";

export interface MemberPointDetail {
  log_id?: number;
  member_ids: number[];
  points: number;
  action_id: number | null;
  action_name: string | null;
}

export interface CustomEventMember {
  event_id: number;
  start_datetime: string;
  end_datetime: string;
  event_name: string;
  point_details: MemberPointDetail[];
}

export interface CreateCustomMemberPayload {
  event_id?: number | null;
  start_datetime: string;
  end_datetime: string;
  event_name: string;
  location_type?: LocationType;
  point_deatils: MemberPointDetail[];
}

export interface CreateCustomPointsResponse {
  event_id: number;
  message: string;
}

export interface UpdateCustomMemberPointDetailPayload {
  log_id: number;
  member_ids: number[];
  points: number;
  action_id: number | null;
  action_name: string | null;
}

// =============================================================================
// Attendance
// =============================================================================

/** A single member's attendance record returned by GET /events/{id}/attendance */
export interface AttendanceRecord {
  Member: {
    id: number;
    gender: Gender;
    uni_college: string | null;
    updated_at: string;
    email: string;
    name: string;
    uni_id: string | null;
    uni_level: number | null;
    created_at: string;
    is_authenticated: number;
    phone_number: string;
  };
  dates: string[];
}

/** Response from GET /events/{id}/attendance */
export interface AttendanceResponse {
  attendance_count: number;
  attendance: AttendanceRecord[];
}

/** Which shape of attendance to ask for. "me" is the caller's own record. */
export type AttendanceType = "count" | "detailed" | "me";

/** Response from POST /attendance/{id}/scan */
export interface ScanAttendanceResponse {
  status: "marked" | "already_marked";
  member_id: number;
  member_name: string;
  uni_id: string | null;
}

export type CertificateLanguage = "ar" | "en";

export interface CertificateMember {
  name: string;
  email: string;
  gender: Gender;
}

export interface CertificateSimpleEvent {
  name: string;
  date: string;
  official: boolean;
}

export interface ManualCertificateMember {
  member_id?: number;
  member?: CertificateMember;
}

export interface ManualCertificateRequest {
  event_id?: number;
  event?: CertificateSimpleEvent;
  members: ManualCertificateMember[];
  language: CertificateLanguage;
}

export interface ManualCertificateResponse {
  message: string;
  recipient_count: number;
  job_id?: number | null;
}

export interface SendCertificatesResponse {
  message: string;
  recipient_count: number;
  job_id?: number | null;
}

/** Response from GET /emails/certificate-event/eligible-count/{event_id} */
export interface CertificateEligibleCount {
  eligible_count: number;
  eligible_members: { id: number; name: string; email: string; gender: Gender }[];
  sent_count: number;
}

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

export interface BackfillResponse {
  created_count: number;
  existing_count: number;
  already_attended_count: number;
  marked_count: number;
  attendance_date: string;
}

// =============================================================================
// Acceptance Blasts
// =============================================================================

export interface AcceptanceBlastResponse {
  message: string;
  /** Recipients claimed and handed to the background job, not recipients delivered to. */
  recipient_count: number;
  emails: string[];
  /** null when there was nobody left to invite, so no job was created. */
  job_id: number | null;
}

export interface TestAcceptanceBlastResponse {
  sent_count: number;
  emails: string[];
}

// =============================================================================
// Custom Email
// =============================================================================

export interface EmailAttachmentInfo {
  url: string;
  filename: string;
  content_type: string;
  size?: number;
}

export interface CustomEmailRequest {
  subject: string;
  html_content: string;
  members: ManualCertificateMember[];
  attachments: EmailAttachmentInfo[];
  language: CertificateLanguage;
}

export interface CustomEmailTestRequest {
  subject: string;
  html_content: string;
  test_recipients: ManualCertificateMember[];
  attachments: EmailAttachmentInfo[];
  language: CertificateLanguage;
}

export interface CustomEmailResponse {
  message: string;
  recipient_count: number;
  job_id?: number | null;
}

export interface CustomEmailTestResponse {
  sent_count: number;
  emails: string[];
}

// =============================================================================
// Blast Emails
// =============================================================================

export type BlastOrderBy = "activity" | "alphabetical";

export interface BlastGuaranteedRecipientInput {
  member_id?: number;
  email?: string;
  name?: string;
}

export interface BlastSendRequest {
  subject: string;
  html_content: string;
  preview_text?: string;
  count: number;
  order_by: BlastOrderBy;
  guaranteed_recipients: BlastGuaranteedRecipientInput[];
  attachments: EmailAttachmentInfo[];
}

export interface BlastSendResponse {
  message: string;
  recipient_count: number;
  guaranteed_count: number;
  algorithmic_count: number;
  job_id?: number | null;
}

export interface BlastTestRequest {
  subject: string;
  html_content: string;
  preview_text?: string;
  test_emails: string[];
  attachments: EmailAttachmentInfo[];
}

export interface BlastTestResponse {
  sent_count: number;
  emails: string[];
}

export interface BlastEligibleCountResponse {
  eligible_count: number;
  remaining_capacity: number | null;
}

// =============================================================================
// Direct Email
// =============================================================================

export interface DirectEmailRequest {
  subject: string;
  html_content: string;
  recipients: BlastGuaranteedRecipientInput[];
  attachments: EmailAttachmentInfo[];
}

export interface DirectEmailResponse {
  message: string;
  recipient_count: number;
  job_id?: number | null;
}

// =============================================================================
// Email Jobs
// =============================================================================

export type EmailJobStatus = "queued" | "running" | "succeeded" | "partial" | "failed";

export type EmailJobType =
  | "event-certificate"
  | "manual-certificate"
  | "custom-email"
  | "direct-email"
  | "blast"
  | "acceptance";

export interface EmailJobModel {
  id: number;
  job_type: EmailJobType;
  status: EmailJobStatus;
  created_by: number;
  event_id: number | null;
  total: number;
  succeeded: number;
  failed: number;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

// =============================================================================
// Sends: the Mail page's outbox (GET /emails/sends)
// =============================================================================

/**
 * Public outbox kinds, distinct from the job types used by event-page polling.
 * A send is one `email_jobs` row, however many emails it went out as.
 */
export type SendKind =
  | "campaign"
  | "event-certificate"
  | "manual-certificate"
  | "acceptance"
  | "event-message"
  | "direct"
  | "team-notification";

/** What the outbox can filter by. `certificate` covers event and manual certificates. */
export type SendKindFilter =
  | "campaign"
  | "certificate"
  | "acceptance"
  | "event-message"
  | "direct"
  | "team-notification";

export interface Send {
  id: number;
  kind: SendKind;
  status: EmailJobStatus;
  subject: string | null;
  event: { id: number; name: string } | null;
  sender: { id: number; name: string };
  total: number;
  succeeded: number;
  failed: number;
  created_at: string;
  finished_at: string | null;
  /** How the send split across the Gmail addresses, e.g. 500 from one and 1,957 from the other. */
  from_addresses: { address: string; count: number }[];
}

export interface SendsPage {
  items: Send[];
  /** Pass as `before` for the next (older) page; null on the last one. */
  next_before: number | null;
}

/** Omitted `kind` means everything except team notifications. `member_id` / `email`: sends that included that person. */
export interface SendsFilters {
  kind?: SendKindFilter;
  member_id?: number;
  email?: string;
}

export interface SendRecipient {
  name: string | null;
  email: string;
  member_id: number | null;
}

export interface SendFailure {
  recipient: string;
  error: string;
}

/** Historical fields may be null when they were never logged. Certificates have no content. */
export interface SendContent {
  subject: string | null;
  preview_text: string | null;
  html_content: string | null;
  attachments: { filename: string; url: string }[];
}

export interface SendDetail extends Send {
  recipients: SendRecipient[];
  failures: SendFailure[];
  content: SendContent | null;
}

/**
 * One certificate email rebuilt for a random person the send reached: who,
 * the subject they got, and their generated certificate. Each call picks again.
 */
export interface CertificateSample {
  recipient: { name: string; email: string; member_id: number | null };
  subject: string;
  event_name: string;
  image_url: string;
}

// =============================================================================
// Email Dashboard (the home page's numbers)
// =============================================================================

export interface EmailDashboardStats {
  addresses: Record<string, { usage: number }>;
  by_type: Record<string, number>;
  total_24h: number;
}

// =============================================================================
// Semesters
// =============================================================================

export type SemesterTerm = "first" | "second" | "summer";

export interface Semester {
  /** UUID - what the admin API and foreign keys use. */
  id: string;
  term: SemesterTerm;
  hijri_year: number;
  /** The Gregorian year the academic year starts in (Fall 2025 → 2025). */
  academic_year_start: number;
  /** The university's code, generated by the DB: 471 / 472 / 475. What `?semester=` takes. */
  hijri_code: number;
  /** Ours, generated by the DB: 251 / 252 / 253. */
  gregorian_code: number;
  /** Generated by the DB: "Fall 2025" / "Spring 2026" / "Summer 2026". */
  name: string;
  /** YYYY-MM-DD, the first day of the semester */
  start_date: string;
  /** YYYY-MM-DD, the last day of the semester (inclusive) */
  end_date: string;
  /** The most recent semester that has started - computed by the API, never set. */
  is_current: boolean;
  is_public: boolean;
}

export interface SemesterInput {
  term: SemesterTerm;
  hijri_year: number;
  academic_year_start: number;
  start_date: string;
  end_date: string;
  is_public: boolean;
}

export interface EventDeletionImpact {
  event_id: number;
  event_name: string;
  resources: { key: string; count: number }[];
  total: number;
  retained_notifications: number;
}

export interface DeletionResourcePage {
  items: { id: string; label: string; details: Record<string, string> }[];
  total: number;
  page: number;
  page_size: number;
}

// =============================================================================
// Google Forms OAuth (Admin Settings)
// =============================================================================

export type GoogleFormsAuthSource = "database" | "env" | "none";

export interface GoogleFormsAuthStatus {
  valid: boolean;
  reason: string | null;
  detail: string | null;
  checked_at: string;
  source: GoogleFormsAuthSource;
  account_email: string | null;
  connected_at: string | null;
  connected_by_name: string | null;
  can_reconnect: boolean;
  reconnect_unavailable_reason: string | null;
}

export interface GoogleFormsAuthStartResponse {
  authorization_url: string;
}

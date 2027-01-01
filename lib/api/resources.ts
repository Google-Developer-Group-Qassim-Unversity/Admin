import { format } from "date-fns";

import type { AccessMe, Perm } from "@/lib/access";
import type { Requester } from "@/lib/api/request";
import { buildEventMediaUploadQuery, type EventMediaKind } from "@/lib/event-media";
import type {
  Assignments,
  CataloguePermission,
  DepartmentGrants,
  GrantEntry,
  MemberAccess,
  SuperAdminEntry,
} from "@/lib/permissions-types";
import type {
  AcceptanceBlastResponse,
  AdminProject,
  AdminProjectList,
  ProjectEventRow,
  ProjectStats,
  ProjectGallerySwitch,
  ProjectStatus,
  Action,
  ActionsResponse,
  ActionWithUsage,
  AttachFormPayload,
  BatchCreateMemberItem,
  BatchCreateMembersResponse,
  CreateActionPayload,
  CreatedMemberResponse,
  CustomEmailRequest,
  CustomEmailResponse,
  CustomEmailTestRequest,
  CustomEmailTestResponse,
  EmailDashboardStats,
  EmailJobModel,
  ExpiryReminder,
  GoogleFormSchema,
  ManualCertificateRequest,
  ManualCertificateResponse,
  ManualMemberCreateRequest,
  ReorderActionsPayload,
  Submission,
  TestAcceptanceBlastResponse,
  UpdateActionPayload,
  UploadResponse,
  AcceptSubmissionPayload,
  AttendanceResponse,
  BlastEligibleCountResponse,
  CertificateSample,
  BlastSendRequest,
  BlastSendResponse,
  BlastTestRequest,
  BlastTestResponse,
  AttendanceType,
  BackfillMember,
  BackfillResponse,
  BonusDetail,
  BonusSummary,
  CertificateEligibleCount,
  CreateBonusPayload,
  CreateContentLinkPayload,
  CreateEventPayload,
  CreateEventRecommendationPayload,
  CreateMagazinePayload,
  CreatePointRequestPayload,
  Department,
  DirectEmailRequest,
  EmailAttachmentInfo,
  DirectEmailResponse,
  DriveRecordingCandidatesResponse,
  DriveStorageQuotaResponse,
  Event,
  EventBonusDetail,
  EventContentLink,
  MeetingUrlVisibility,
  EventDetails,
  EventPoints,
  EventRecommendation,
  UpdateEventPoints,
  EventHistory,
  EventDeletionImpact,
  EventFeedbackSummary,
  DeletionResourcePage,
  EventStatus,
  EventsPageParams,
  Form,
  GoogleFormsAuthStartResponse,
  GoogleFormsAuthStatus,
  MakeRecordingCandidatePublicResponse,
  Magazine,
  MagazineFile,
  Member,
  MemberStats,
  MembersPageParams,
  DepartmentPointsHistory,
  DepartmentPointsTotals,
  MonthlyBestResponse,
  Paginated,
  PointRequest,
  PointRequestStatus,
  ReviewPointRequestPayload,
  ScanAttendanceResponse,
  Semester,
  SemesterInput,
  SendCertificatesResponse,
  SendDetail,
  SendsFilters,
  SendsPage,
  UpdateBonusPayload,
  UpdateContentLinkPayload,
  UpdateEventPayload,
  UpdateEventRegistrationPayload,
  UpdateFormPayload,
  UpdateMagazinePayload,
  UpsertEventBonusPayload,
} from "@/lib/api-types";
import type {
  ClubDepartment,
  ClubMembership,
  ClubOverview,
  ClubRoleKey,
  DepartmentSettings,
  RosterEntry,
} from "@/lib/club-structure-types";
import type {
  AmendRequestInput,
  AskExceptionInput,
  BookingException,
  BumpOutcome,
  EventRequestDetail,
  EventSettingsInput,
  InboxItem,
  MonthlyTargets,
  NotificationScope,
  PaginatedNotifications,
  PaginatedRequests,
  PipelineCalendar,
  PipelineMe,
  PipelineOverlaps,
  PipelineTeam,
  RequestListParams,
  UpdateDetailsInput,
} from "@/lib/pipeline-types";

export interface EventsFilters {
  semester?: string;
  startDate?: Date;
  endDate?: Date;
}

export type CacheResetResponse = {
  success: boolean;
  message: string;
  result?: { ok?: boolean; revalidated?: boolean; at?: number };
};

/**
 * How long a shared read (same response for every admin who could call it)
 * sits in Next's server Data Cache. Short enough that a write from one admin
 * reads back as current for another within a few seconds; long enough that a
 * burst of navigations doesn't re-hit the backend for each one. Client-side
 * freshness for the *acting* admin is a separate layer - see
 * `hooks/use-event.ts`'s `useEventCacheUpdates`/`useClubMutation`'s
 * `invalidateQueries`, which give them an instant view of their own writes
 * regardless of this TTL.
 */
const CACHE_TTL = 15;

/** Sends per page of the Mail page's outbox. */
export const SENDS_PAGE_SIZE = 30;

/**
 * The endpoints this app calls, grouped by what they are about.
 *
 * Each entry here is the URL and the payload shape and nothing else - the
 * token, the headers, the query string and the error handling all live in
 * `Requester`.
 */
export function createApi(request: Requester) {
  const submissions = {
    list: (eventId: number) => request.json<Submission[]>(`/events/submissions/${eventId}`),
    accept: (payload: AcceptSubmissionPayload[]) =>
      request.json<void>("/submissions/accept", { method: "PUT", body: payload }),
    resetEmailSent: (eventId: number, ids: number[]) =>
      request.json<{ status: string }>(`/submissions/reset-email-sent/${eventId}`, { method: "PUT", body: ids }),
  };
  const events = {
    list: (filters?: EventsFilters) =>
      request.json<Event[]>("/events/", {
        query: {
          semester: filters?.semester === "all" ? undefined : filters?.semester,
          start_date: filters?.startDate ? format(filters.startDate, "yyyy-MM-dd") : undefined,
          end_date: filters?.endDate ? format(filters.endDate, "yyyy-MM-dd") : undefined,
        },
        revalidate: CACHE_TTL,
        tags: ["events"],
      }),

    listPaginated: (params: EventsPageParams) =>
      request.json<Paginated<Event>>("/events/paginated", {
        query: {
          page: params.page,
          page_size: params.pageSize,
          semester: params.semester && params.semester !== "all" ? params.semester : undefined,
          status: params.status,
          phase: params.phase,
          registration_status: params.registrationStatus,
          search: params.search?.trim() ? params.search.trim() : undefined,
          exclude_custom: params.excludeCustom ? true : undefined,
        },
        revalidate: CACHE_TTL,
        tags: ["events"],
      }),

    get: (id: number | string) => request.json<Event>(`/events/${id}`, { revalidate: CACHE_TTL, tags: ["events", `event-${id}`] }),

    details: (id: number | string) =>
      request.json<EventDetails>(`/events/${id}/details`, { revalidate: CACHE_TTL, tags: ["events", `event-${id}`] }),

    points: (id: number | string) => request.json<EventPoints>(`/events/${id}/points`),
    updatePoints: (id: number, payload: UpdateEventPoints) =>
      request.json<EventPoints>(`/events/${id}/points`, { method: "PUT", body: payload }),

    /** Who did what to the event from /events, oldest first. Never cached: it changes with every edit. */
    history: (id: number | string) => request.json<EventHistory>(`/events/${id}/history`),

    recommendations: (eventId: number) =>
      request.json<EventRecommendation[]>(`/events/${eventId}/recommendations`),

    recommend: (eventId: number, payload: CreateEventRecommendationPayload) =>
      request.json<EventRecommendation>(`/events/${eventId}/recommendations`, {
        method: "POST",
        body: payload,
      }),

    removeRecommendation: (eventId: number, memberId: number) =>
      request.json<{ message: string }>(`/events/${eventId}/recommendations/${memberId}`, {
        method: "DELETE",
      }),

    create: (payload: CreateEventPayload) => request.json<Event>("/events", { method: "POST", body: payload }),

    update: (id: number, payload: UpdateEventPayload) =>
      request.json<Event>(`/events/${id}`, { method: "PUT", body: payload }),

    updateMeetingUrl: (
      id: number,
      payload: { meetingUrl?: string | null; meetingUrlVisibility?: MeetingUrlVisibility }
    ) => {
      const body: Record<string, string | null> = {};
      if (payload.meetingUrl !== undefined) body.meeting_url = payload.meetingUrl;
      if (payload.meetingUrlVisibility !== undefined) {
        body.meeting_url_visibility = payload.meetingUrlVisibility;
      }
      return request.json<Event>(`/events/${id}/meeting-url`, { method: "PUT", body });
    },

    setStatus: (id: number, status: EventStatus, options?: { open_registration?: boolean }) =>
      request.json<Event>(`/events/${id}/status`, {
        method: "PUT",
        body: {
          status,
          ...(options?.open_registration !== undefined ? { open_registration: options.open_registration } : {}),
        },
      }),

    setRegistration: (id: number, payload: UpdateEventRegistrationPayload) =>
      request.json<Form>(`/events/${id}/registration`, { method: "PUT", body: payload }),

    deletionImpact: (id: number) => request.json<EventDeletionImpact>(`/events/${id}/deletion-impact`),

    deletionResource: (id: number, resource: string, page: number) =>
      request.json<DeletionResourcePage>(`/events/${id}/deletion-impact/${encodeURIComponent(resource)}`, { query: { page, page_size: 20 } }),

    remove: (id: number) => request.json<{ detail: string }>(`/events/${id}`, { method: "DELETE" }),

    /** Manually pasted links to event content (Drive/YouTube), for the Content tab. */
    createContentLink: (id: number, payload: CreateContentLinkPayload) =>
      request.json<EventContentLink>(`/events/${id}/content-links`, { method: "POST", body: payload }),

    /** Streamed multipart upload of slides into Google Drive under GDG Website/{event name} (event #{id})/. */
    uploadDriveSlides: (id: number, file: File, onProgress?: (progress: number) => void) =>
      request.file<EventContentLink>(`/upload/drive-slides/?event_id=${id}`, file, onProgress),

    /** Multipart upload of an event report or photo (R2-backed, authorized for events.media_upload or events.edit). */
    uploadEventMedia: (
      id: number,
      file: File,
      options: { kind: EventMediaKind; label?: string; published?: boolean },
      onProgress?: (progress: number) => void,
    ) =>
      request.file<EventContentLink>(
        `/upload/event-media/?${buildEventMediaUploadQuery({ eventId: id, ...options })}`,
        file,
        onProgress,
      ),

    updateContentLink: (id: number, linkId: string, payload: UpdateContentLinkPayload) =>
      request.json<EventContentLink>(`/events/${id}/content-links/${linkId}`, { method: "PUT", body: payload }),

    removeContentLink: (id: number, linkId: string) =>
      request.json<{ detail: string }>(`/events/${id}/content-links/${linkId}`, { method: "DELETE" }),

    /** Google Meet recording candidates in Drive for this event. */
    getRecordingCandidates: (id: number) =>
      request.json<DriveRecordingCandidatesResponse>(`/events/${id}/drive-recording-candidates`),

    /** Grant public view permission to a recording candidate file in Drive. */
    makeRecordingCandidatePublic: (id: number, fileId: string) =>
      request.json<MakeRecordingCandidatePublicResponse>(
        `/events/${id}/drive-recording-candidates/${fileId}/make-public`,
        { method: "POST" }
      ),

    /** Storage quota telemetry for the organizer's Google Drive (fail-soft). */
    getDriveStorageQuota: () =>
      request.json<DriveStorageQuotaResponse>("/upload/drive-storage-quota", { revalidate: 60 }),

    /** Events that can carry certificates. */
    withCertificates: () => events.list(),
  };

  // Publication & cancellation transitions. Registration opening/closing is
  // orthogonal and goes through `events.setRegistration`.
  const eventStatus = {
    publish: (id: number, openRegistration?: boolean) =>
      events.setStatus(id, "published", openRegistration !== undefined ? { open_registration: openRegistration } : undefined),
    unpublish: (id: number) => events.setStatus(id, "draft"),
    cancel: (id: number) => events.setStatus(id, "cancelled"),
  };

  const attendance = {
    /** `day` is an event day's id, "all", or "exclusive_all" (came every day). */
    forEvent: (eventId: number, day: string, type: AttendanceType = "detailed") =>
      request.json<AttendanceResponse>(`/attendance/${eventId}`, {
        query: day === "all" || day === "exclusive_all" ? { type, day } : { type, event_day_id: day },
      }),

    feedback: (eventId: number) =>
      request.json<EventFeedbackSummary>(`/attendance/${eventId}/feedback`),

    markManual: (eventId: number, memberIds: number[], eventDayIds: string[]) =>
      request.json<{ success: number; failed: number }>(`/attendance/${eventId}/manual`, {
        method: "POST",
        body: { member_ids: memberIds, event_day_ids: eventDayIds },
      }),

    removeManual: (eventId: number, memberIds: number[], eventDayIds: string[]) =>
      request.json<{ success: number; failed: number }>(`/attendance/${eventId}/manual`, {
        method: "DELETE",
        body: { member_ids: memberIds, event_day_ids: eventDayIds },
      }),

    backfill: (eventId: number, members: BackfillMember[], eventDayId: string) =>
      request.json<BackfillResponse>(`/attendance/${eventId}/backfill`, {
        method: "POST",
        body: { members, event_day_id: eventDayId },
      }),

    /** `sig` is the card QR's signature; without a day, the backend takes the day it is now. */
    scan: (eventId: number, uuid: string, eventDayId?: string, sig?: string) =>
      request.json<ScanAttendanceResponse>(`/attendance/${eventId}/scan`, {
        method: "POST",
        body: { uuid, event_day_id: eventDayId, sig },
      }),
  };

  const certificates = {
    sendForEvent: (eventId: number) =>
      request.json<SendCertificatesResponse>(`/emails/${eventId}`, { method: "POST" }),

    eligibleCount: (eventId: number) =>
      request.json<CertificateEligibleCount>(`/emails/certificate-event/eligible-count/${eventId}`),

    sendManual: (payload: ManualCertificateRequest) =>
      request.json<ManualCertificateResponse>("/emails/manual-certificate", { method: "POST", body: payload }),
  };

  const actions = {
    list: () => request.json<ActionsResponse>("/actions"),
    /** Every action with how often bonuses used it. */
    all: () => request.json<ActionWithUsage[]>("/actions/all"),
    create: (payload: CreateActionPayload) =>
      request.json<Action>("/actions", { method: "POST", body: payload }),
    update: (actionId: number, payload: UpdateActionPayload) =>
      request.json<Action>(`/actions/${actionId}`, { method: "PUT", body: payload }),
    reorder: (payload: ReorderActionsPayload) =>
      request.json<void>("/actions/reorder", { method: "PUT", body: payload }),
    remove: (actionId: number, replacementId?: number | null) =>
      request.json<void>(`/actions/${actionId}`, {
        method: "DELETE",
        query: { replacement_id: replacementId || undefined },
      }),
  };

  /** Mail outbox, blasts, direct emails, custom event emails, acceptance blasts, and job status. */
  const emails = {
    sends: (filters: SendsFilters, before?: number) =>
      request.json<SendsPage>("/emails/sends", {
        query: { kind: filters.kind, member_id: filters.member_id, email: filters.email, before, limit: SENDS_PAGE_SIZE },
      }),

    send: (id: number) => request.json<SendDetail>(`/emails/sends/${id}`),

    /** A certificate send's email for one random recipient it reached; generating the PNG takes a few seconds. */
    certificateSample: (id: number) => request.json<CertificateSample>(`/emails/sends/${id}/certificate-sample`),

    /** Members the club can email, and what is left of today's Gmail sending capacity. */
    blastEligibleCount: () =>
      request.json<BlastEligibleCountResponse>("/emails/blast/eligible-count", { query: { provider: "google" } }),

    blast: (body: BlastSendRequest) => request.json<BlastSendResponse>("/emails/blast", { method: "POST", body }),

    blastTest: (body: BlastTestRequest) => request.json<BlastTestResponse>("/emails/blast/test", { method: "POST", body }),

    uploadAttachment: (file: File) => request.upload<EmailAttachmentInfo>("/email-attachment", file),

    direct: (body: DirectEmailRequest) => request.json<DirectEmailResponse>("/emails/direct", { method: "POST", body }),

    custom: (eventId: number, payload: CustomEmailRequest) =>
      request.json<CustomEmailResponse>(`/emails/custom/${eventId}`, { method: "POST", body: payload }),

    customTest: (eventId: number, payload: CustomEmailTestRequest) =>
      request.json<CustomEmailTestResponse>(`/emails/custom/${eventId}/test`, { method: "POST", body: payload }),

    sendAcceptanceBlasts: (eventId: number, subject: string, htmlContent: string) =>
      request.html<AcceptanceBlastResponse>(`/emails/acceptance/blasts/${eventId}`, htmlContent, {
        query: { subject },
      }),

    sendAcceptanceTestBlasts: (subject: string, htmlContent: string, emails: string[]) =>
      request.html<TestAcceptanceBlastResponse>("/emails/acceptance/test", htmlContent, {
        query: { subject, emails },
      }),

    job: (jobId: number) => request.json<EmailJobModel>(`/emails/jobs/${jobId}`),

    dashboardStats: (period = 1) =>
      request.json<EmailDashboardStats>("/emails/stats/dashboard", { query: { period } }),
  };


  const departments = {
    list: (params?: { endDate?: string }) =>
      request.json<Department[]>("/departments", {
        query: { end_date: params?.endDate || undefined },
        revalidate: CACHE_TTL,
        tags: ["departments"],
      }),

    get: (id: number) =>
      request.json<Department>(`/departments/${id}`, { revalidate: CACHE_TTL, tags: ["departments"] }),
  };

  const forms = {
    forEvent: (eventId: number) => request.json<Form>(`/events/${eventId}/form/`),

    update: (formId: number, payload: UpdateFormPayload) =>
      request.json<Form>(`/forms/${formId}/`, { method: "PUT", body: payload }),

    attach: (eventId: number, adminGoogleEmail: string) =>
      request.json<Form>(`/forms/${eventId}/attach`, {
        method: "POST",
        body: { admin_google_email: adminGoogleEmail } satisfies AttachFormPayload,
      }),

    unattach: (eventId: number) => request.json<Form>(`/forms/${eventId}/unattach`, { method: "POST" }),

    schema: (formId: number) => request.json<GoogleFormSchema>(`/forms/${formId}/schema`),

    googleAuthStatus: (force?: boolean) =>
      request.json<GoogleFormsAuthStatus>("/forms/google-auth/status", {
        query: { force: force ? true : undefined },
      }),

    startGoogleAuth: () =>
      request.json<GoogleFormsAuthStartResponse>("/forms/google-auth/start", { method: "POST" }),

    exchangeGoogleAuth: (code: string, state: string) =>
      request.json<GoogleFormsAuthStatus>("/forms/google-auth/exchange", {
        method: "POST",
        body: { code, state },
      }),
  };

  const members = {
    list: () => request.json<Member[]>("/members"),

    listPaginated: (params: MembersPageParams) =>
      request.json<Paginated<Member>>("/members/paginated", {
        query: {
          page: params.page,
          page_size: params.pageSize,
          search: params.search?.trim() ? params.search.trim() : undefined,
          sort_by: params.sortBy,
          order: params.order,
        },
        revalidate: CACHE_TTL,
        tags: ["members"],
      }),

    stats: () => request.json<MemberStats>("/members/stats", { revalidate: CACHE_TTL, tags: ["members"] }),

    get: (id: number) => request.json<Member>(`/members/${id}`),

    createManual: (data: ManualMemberCreateRequest) =>
      request.json<CreatedMemberResponse>("/members/manual", { method: "POST", body: data }),

    batchCreate: (members: BatchCreateMemberItem[]) =>
      request.json<BatchCreateMembersResponse>("/members/batch", { method: "POST", body: { members } }),
  };

  // Reads default to the current semester when `semesterId` is omitted; writes
  // always name the semester they change.
  const clubScope = (semesterId: string, departmentId: number) =>
    `/club-structure/semesters/${semesterId}/departments/${departmentId}`;
  const clubStructure = {
    overview: (semesterId?: string) =>
      request.json<ClubOverview>("/club-structure", {
        query: { semester_id: semesterId },
        revalidate: CACHE_TTL,
        tags: ["club-structure"],
      }),
    department: (id: number) =>
      request.json<ClubDepartment>(`/club-structure/departments/${id}`, { revalidate: CACHE_TTL, tags: ["club-structure"] }),
    roster: (id: number, semesterId: string) =>
      request.json<RosterEntry[]>(`/club-structure/departments/${id}/roster`, {
        query: { semester_id: semesterId },
        revalidate: CACHE_TTL,
        tags: ["club-structure"],
      }),
    createDepartment: (body: DepartmentSettings, semesterId: string) =>
      request.json<ClubDepartment>("/club-structure/departments", {
        method: "POST", body, query: { semester_id: semesterId },
      }),
    updateDepartment: (id: number, body: DepartmentSettings) =>
      request.json<ClubDepartment>(`/club-structure/departments/${id}`, { method: "PUT", body }),
    setActive: (id: number, active: boolean) =>
      request.json<ClubDepartment>(`/club-structure/departments/${id}/${active ? "restore" : "archive"}`, {
        method: "POST",
      }),
    addToSemester: (semesterId: string, departmentId: number) =>
      request.json<ClubDepartment>(clubScope(semesterId, departmentId), { method: "POST" }),
    removeFromSemester: (semesterId: string, departmentId: number) =>
      request.json<{ removed: number }>(clubScope(semesterId, departmentId), { method: "DELETE" }),
    addMember: (semesterId: string, departmentId: number, memberId: number) =>
      request.json<ClubMembership>(`${clubScope(semesterId, departmentId)}/members`, {
        method: "POST", body: { member_id: memberId },
      }),
    removeMember: (semesterId: string, departmentId: number, memberId: number) =>
      request.json<{ removed: number }>(`${clubScope(semesterId, departmentId)}/members/${memberId}`, {
        method: "DELETE",
      }),
    grantRole: (
      semesterId: string,
      departmentId: number,
      memberId: number,
      role: ClubRoleKey,
      replacesMemberId: number | null = null,
    ) =>
      request.json<ClubMembership>(`${clubScope(semesterId, departmentId)}/members/${memberId}/roles/${role}`, {
        method: "PUT", body: { replaces_member_id: replacesMemberId },
      }),
    revokeRole: (semesterId: string, departmentId: number, memberId: number, role: ClubRoleKey) =>
      request.json<{ removed: number }>(`${clubScope(semesterId, departmentId)}/members/${memberId}/roles/${role}`, {
        method: "DELETE",
      }),
    copyFrom: (semesterId: string, sourceSemesterId: string) =>
      request.json<{ copied: number }>(`/club-structure/semesters/${semesterId}/copy-from/${sourceSemesterId}`, {
        method: "POST",
      }),
  };

  const semesters = {
    list: () => request.json<Semester[]>("/semesters"),
    create: (body: SemesterInput) => request.json<Semester>("/semesters", { method: "POST", body }),
    update: (id: string, body: SemesterInput) => request.json<Semester>(`/semesters/${id}`, { method: "PUT", body }),
    remove: (id: string) => request.json<{ detail: string }>(`/semesters/${id}`, { method: "DELETE" }),
  };

  // The events pipeline. Every read here is per caller (it depends on which
  // departments they act for), so none of them opt into the shared Data Cache.
  const pipeline = {
    me: () => request.json<PipelineMe>("/pipeline/me"),
    calendar: (from: string, to: string) => request.json<PipelineCalendar>("/pipeline/calendar", { query: { from, to } }),
    ban: (dates: string[], reason: string) =>
      request.json<{ block_id: string; count: number }>("/pipeline/calendar/bans", { method: "PUT", body: { dates, reason } }),
    unban: (dates: string[]) =>
      request.json<{ count: number }>("/pipeline/calendar/bans", { method: "DELETE", body: { dates } }),
    editBlock: (blockId: string, reason: string) =>
      request.json<{ block_id: string; count: number }>(`/pipeline/calendar/blocks/${blockId}`, {
        method: "PATCH",
        body: { reason },
      }),
    removeBlock: (blockId: string) =>
      request.json<{ block_id: string; count: number }>(`/pipeline/calendar/blocks/${blockId}`, { method: "DELETE" }),
    notifications: ({ unread = false, scope = "mine" }: { unread?: boolean; scope?: NotificationScope } = {}) =>
      request.json<PaginatedNotifications>("/pipeline/notifications", {
        query: { unread: unread || undefined, scope },
      }),
    readNotification: (id: string) =>
      request.json<{ count: number }>(`/pipeline/notifications/${id}/read`, { method: "POST" }),
    readAllNotifications: (scope: NotificationScope = "mine") =>
      request.json<{ count: number }>("/pipeline/notifications/read-all", { method: "POST", query: { scope } }),
    overlaps: (dates: string[], ignore?: string) =>
      request.json<PipelineOverlaps>("/pipeline/overlaps", { query: { dates, ignore } }),
  };

  const pipelineRequests = {
    /**
     * The requests the caller can see. `team` is that team's desk instead:
     * everything that reached the team, from any department.
     */
    list: (params: RequestListParams = {}) =>
      request.json<PaginatedRequests>("/pipeline/requests", {
        query: {
          department_id: params.departmentIds,
          stage: params.stage,
          state: params.state,
          team: params.team,
          team_status: params.teamStatuses,
          page: params.page,
          page_size: params.pageSize,
        },
      }),
    get: (id: string) => request.json<EventRequestDetail>(`/pipeline/requests/${id}`),
    qr: (id: string, format: "png" | "svg" = "png") =>
      request.blob(`/pipeline/requests/${id}/qr`, { query: { format } }),
    book: (departmentId: number, dates: string[], bumps: Record<string, BumpOutcome> = {}) =>
      request.json<EventRequestDetail>("/pipeline/requests", {
        method: "POST", body: { department_id: departmentId, dates, bumps },
      }),
    redate: (id: string, dates: string[], bumps: Record<string, BumpOutcome> = {}) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/dates`, {
        method: "PUT", body: { dates, bumps },
      }),
    updateDetails: (id: string, body: UpdateDetailsInput) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/details`, { method: "PUT", body }),
    cancel: (id: string) => request.json<EventRequestDetail>(`/pipeline/requests/${id}/cancel`, { method: "POST" }),
    remove: (id: string) => request.json<{ detail: string }>(`/pipeline/requests/${id}`, { method: "DELETE" }),
    saveBrief: (id: string, team: PipelineTeam, brief: Record<string, unknown>) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/briefs/${team}`, { method: "PUT", body: { brief } }),
    saveDeliverable: (id: string, team: PipelineTeam, deliverable: Record<string, unknown>) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/deliverables/${team}`, {
        method: "PUT",
        body: { deliverable },
      }),
    uploadPoster: (id: string, file: File) => request.file<EventRequestDetail>(`/pipeline/requests/${id}/poster`, file),
    /** Design's presentation template: a PDF/PowerPoint file, or a link. */
    uploadTemplate: (id: string, file: File) => request.file<EventRequestDetail>(`/pipeline/requests/${id}/template`, file),
    linkTemplate: (id: string, url: string) =>
      request.form<EventRequestDetail>(`/pipeline/requests/${id}/template`, { url }),
    removeTemplate: (id: string) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/template`, { method: "DELETE" }),
    tick: (id: string, team: PipelineTeam, item: string, done: boolean) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/tasks/${team}/extras/${item}`, {
        method: "PUT",
        body: { done },
      }),
    /** Logistics has a Google Meet link made on the club's calendar from the confirmation's dates and times. */
    generateMeet: (id: string) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/deliverables/logistics/meet`, { method: "POST" }),
    submit: (id: string) => request.json<EventRequestDetail>(`/pipeline/requests/${id}/submit`, { method: "POST" }),
    returnToTeam: (id: string, notes: string) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/return`, { method: "POST", body: { notes } }),
    resubmit: (id: string) => request.json<EventRequestDetail>(`/pipeline/requests/${id}/resubmit`, { method: "POST" }),
    complete: (id: string, team: PipelineTeam) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/tasks/${team}/complete`, { method: "POST" }),
    /** Say you have a team's task, and when you expect to finish it. */
    take: (id: string, team: PipelineTeam, expectedOn: string | null) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/tasks/${team}/taken`, {
        method: "PUT",
        body: { expected_on: expectedOn },
      }),
    leave: (id: string, team: PipelineTeam) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/tasks/${team}/taken`, { method: "DELETE" }),
    inbox: () => request.json<InboxItem[]>("/pipeline/inbox"),
    /** Publishes the request's event. Registration opens with it unless `openRegistration` is false. */
    publish: (id: string, openRegistration = true) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/publish`, {
        method: "POST",
        body: { open_registration: openRegistration },
      }),
    /** The event's own settings, set from the Publish station while the pipeline holds it. */
    updateEvent: (id: string, body: EventSettingsInput) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/event`, { method: "PUT", body }),
    /** Amend a submitted or published request in one atomic step, with selective team reopen. */
    amend: (id: string, body: AmendRequestInput) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/amend`, { method: "POST", body }),
    /** Reopen one finished team's task without wiping its deliverable. */
    reopenTask: (id: string, team: PipelineTeam, reason: string) =>
      request.json<EventRequestDetail>(`/pipeline/requests/${id}/tasks/${team}/reopen`, {
        method: "POST",
        body: { reason },
      }),
  };

  /** Days past the booking deadline: a department asks, whoever may answer says yes or no. */
  const bookingExceptions = {
    list: ({ pending = false }: { pending?: boolean } = {}) =>
      request.json<BookingException[]>("/pipeline/exceptions", { query: { pending: pending || undefined } }),
    ask: (body: AskExceptionInput) => request.json<BookingException>("/pipeline/exceptions", { method: "POST", body }),
    answer: (id: string, body: { approve: boolean; note: string | null }) =>
      request.json<BookingException>(`/pipeline/exceptions/${id}/answer`, { method: "POST", body }),
    withdraw: (id: string) => request.json<BookingException>(`/pipeline/exceptions/${id}/withdraw`, { method: "POST" }),
  };

  const access = {
    /** What the signed-in person can do. Never cached on the server: it is per person. */
    me: () => request.json<AccessMe>("/access/me"),
    /** The permissions the signed-in person has for one event (department-scoped ones against its department). */
    forEvent: (eventId: number) =>
      request.json<{ event_id: number; permissions: Perm[] }>(`/access/events/${eventId}`),
  };

  const permissions = {
    catalogue: () => request.json<CataloguePermission[]>("/permissions/catalogue"),
    assignments: () => request.json<Assignments>("/permissions/assignments"),
    setShared: (permissions: Perm[]) =>
      request.json<Assignments>("/permissions/shared", { method: "PUT", body: { permissions } }),
    setDepartment: (departmentId: number, permissions: Perm[]) =>
      request.json<Assignments>(`/permissions/departments/${departmentId}`, { method: "PUT", body: { permissions } }),
    superAdmins: () => request.json<SuperAdminEntry[]>("/permissions/super-admins"),
    /** What one member can do, and why. Super admins only. */
    member: (memberId: number) => request.json<MemberAccess>(`/permissions/members/${memberId}`),
    /** The signed-in person's own access, explained: every staff member can see theirs. */
    mine: () => request.json<MemberAccess>("/permissions/me"),
    addSuperAdmin: (memberId: number) =>
      request.json<SuperAdminEntry[]>("/permissions/super-admins", { method: "POST", body: { member_id: memberId } }),
    removeSuperAdmin: (memberId: number) =>
      request.json<SuperAdminEntry[]>(`/permissions/super-admins/${memberId}`, { method: "DELETE" }),
    grants: (departmentId: number, history: boolean) =>
      request.json<DepartmentGrants>(`/permissions/departments/${departmentId}/grants`, {
        query: { history: history ? true : undefined },
      }),
    grant: (departmentId: number, memberId: number, permission: Perm) =>
      request.json<GrantEntry>(`/permissions/departments/${departmentId}/grants`, {
        method: "POST",
        body: { member_id: memberId, permission },
      }),
    revoke: (departmentId: number, grantId: string) =>
      request.json<{ detail: string }>(`/permissions/departments/${departmentId}/grants/${grantId}`, {
        method: "DELETE",
      }),
  };

  const bonuses = {
    list: (options?: { semester?: string | number; standaloneOnly?: boolean; eventId?: number }) =>
      request.json<BonusSummary[]>("/bonuses", {
        query: {
          semester: options?.semester !== undefined && options.semester !== "all" ? options.semester : undefined,
          standalone_only: options?.standaloneOnly ? true : undefined,
          event_id: options?.eventId,
        },
      }),
    get: (bonusId: string) => request.json<BonusDetail>(`/bonuses/${encodeURIComponent(bonusId)}`),
    create: (body: CreateBonusPayload) => request.json<BonusDetail>("/bonuses", { method: "POST", body }),
    update: (bonusId: string, body: UpdateBonusPayload) =>
      request.json<BonusDetail>(`/bonuses/${encodeURIComponent(bonusId)}`, { method: "PUT", body }),
    remove: (bonusId: string) =>
      request.json<{ message: string }>(`/bonuses/${encodeURIComponent(bonusId)}`, { method: "DELETE" }),
    byEvent: (eventId: number | string) =>
      request.json<EventBonusDetail>(`/bonuses/by-event/${encodeURIComponent(String(eventId))}`),
    upsertByEvent: (eventId: number | string, body: UpsertEventBonusPayload) =>
      request.json<EventBonusDetail>(`/bonuses/by-event/${encodeURIComponent(String(eventId))}`, {
        method: "PUT",
        body,
      }),
  };

  // Monthly targets for the departments (GDG-59), super admins by default (`kpi.targets`).
  const kpi = {
    targets: (month?: string) => request.json<MonthlyTargets>("/kpi/targets", { query: { month } }),
    setTargets: (month: string, targets: { department_id: number; points: number | null }[]) =>
      request.json<MonthlyTargets>(`/kpi/targets/${month}`, { method: "PUT", body: { targets } }),
  };

  const uploads = {
    file: (file: File) => request.upload<UploadResponse>("/", file),
  };

  const cache = {
    resetLeaderboard: () => request.json<CacheResetResponse>("/cache/reset", { method: "POST" }),
  };

  const projectGallery = {
    get: () => request.json<ProjectGallerySwitch>("/project-gallery"),
    set: (enabled: boolean) => request.json<ProjectGallerySwitch>("/project-gallery", { method: "PUT", body: { enabled } }),
  };

  const expiryReminder = {
    get: () => request.json<ExpiryReminder>("/expiry-reminder"),
    set: (enabled: boolean) => request.json<ExpiryReminder>("/expiry-reminder", { method: "PUT", body: { enabled } }),
  };

  const points = {
    monthly: (params?: { semester?: number; month?: string; top?: number }) =>
      request.json<MonthlyBestResponse>("/points/monthly", {
        query: {
          semester: params?.semester,
          month: params?.month,
          top: params?.top,
        },
      }),
    departments: () => request.json<DepartmentPointsTotals>("/points/departments/total"),
    department: (id: number) => request.json<DepartmentPointsHistory>(`/points/departments/${id}`),
  };

  const magazines = {
    list: (includeHidden = true) =>
      request.json<Magazine[]>("/magazines", {
        query: { include_hidden: includeHidden ? true : undefined },
      }),
    /** Send a PDF. Its pages are made afterwards: ask `file` how far they got. */
    uploadFile: (file: File, onProgress?: (percent: number) => void) =>
      request.file<MagazineFile>("/magazines/files", file, onProgress),
    file: (id: string) => request.json<MagazineFile>(`/magazines/files/${id}`),
    create: (body: CreateMagazinePayload) =>
      request.json<Magazine>("/magazines", { method: "POST", body }),
    update: (id: string, body: UpdateMagazinePayload) =>
      request.json<Magazine>(`/magazines/${id}`, { method: "PATCH", body }),
    remove: (id: string) =>
      request.json<{ message: string }>(`/magazines/${id}`, { method: "DELETE" }),
  };

  const projects = {
    list: (query: { status?: ProjectStatus; hidden?: boolean; event_id?: number; search?: string; page?: number; page_size?: number }) =>
      request.json<AdminProjectList>("/projects/admin", { query }),
    get: (id: string) => request.json<AdminProject>(`/projects/admin/${id}`),
    stats: () => request.json<ProjectStats>("/projects/admin/stats"),
    events: (search?: string) => request.json<ProjectEventRow[]>("/projects/admin/events", { query: { search } }),
    setIntake: (eventId: number, accepts_projects: boolean) =>
      request.json<{ message: string }>(`/projects/admin/events/${eventId}`, { method: "PUT", body: { accepts_projects } }),
    /** `version` is the one that was read: the backend refuses when the owner saved since. */
    approve: (id: string, version: number) =>
      request.json<AdminProject>(`/projects/admin/${id}/approve`, { method: "POST", body: { version } }),
    reject: (id: string, version: number, reason: string) =>
      request.json<AdminProject>(`/projects/admin/${id}/reject`, { method: "POST", body: { version, reason } }),
    setHidden: (id: string, hidden: boolean) =>
      request.json<AdminProject>(`/projects/admin/${id}/hidden`, { method: "PUT", body: { hidden } }),
    setFeatured: (id: string, featured: boolean) =>
      request.json<AdminProject>(`/projects/admin/${id}/featured`, { method: "PUT", body: { featured } }),
    remove: (id: string) => request.json<{ message: string }>(`/projects/admin/${id}`, { method: "DELETE" }),
  };

  const pointRequests = {
    list: (params?: { status?: PointRequestStatus; semester?: number; mine?: boolean }) =>
      request.json<PointRequest[]>("/point-requests", {
        query: {
          ...(params?.status ? { status: params.status } : {}),
          ...(params?.semester != null ? { semester: params.semester } : {}),
          ...(params?.mine ? { mine: true } : {}),
        },
      }),
    get: (id: string) => request.json<PointRequest>(`/point-requests/${id}`),
    create: (payload: CreatePointRequestPayload) =>
      request.json<PointRequest>("/point-requests", { method: "POST", body: payload }),
    approve: (id: string, payload?: ReviewPointRequestPayload) =>
      request.json<PointRequest>(`/point-requests/${id}/approve`, {
        method: "POST",
        body: payload ?? {},
      }),
    reject: (id: string, payload?: ReviewPointRequestPayload) =>
      request.json<PointRequest>(`/point-requests/${id}/reject`, {
        method: "POST",
        body: payload ?? {},
      }),
    withdraw: (id: string) =>
      request.json<{ message: string }>(`/point-requests/${id}`, { method: "DELETE" }),
  };

  return {
    submissions, access, permissions, events, eventStatus, attendance, certificates, emails, actions, points, magazines, projects, pointRequests, departments, forms, members, clubStructure,
    semesters, pipeline, pipelineRequests, bookingExceptions, bonuses, kpi, uploads, cache, projectGallery, expiryReminder,
  };
}

export type Api = ReturnType<typeof createApi>;

/**
 * Persists the acceptance email dialog's draft in localStorage, keyed per event,
 * so sending acceptance emails in multiple batches does not wipe the subject,
 * WhatsApp group link, or template edits between opens (GDG-38).
 */

export interface AcceptanceEventSnapshot {
  name: string;
  start_datetime: string;
  end_datetime: string;
  /** Each day with its hours: an event can be on days that don't follow each other. */
  days?: { starts_at: string; ends_at: string }[];
  location: string;
  meeting_url?: string | null;
}

export interface AcceptanceDraft {
  /** Custom subject. Omitted until the admin changes it from the event's default subject. */
  subject?: string;
  whatsappUrl: string;
  /** Edited innerHTML of the email body. Omitted until the admin edits the template body. */
  bodyHtml?: string;
  /** Event details used to build `bodyHtml`, so edits are not restored over changed event details. */
  eventSnapshot?: AcceptanceEventSnapshot;
}

export interface ResolvedAcceptanceDraft {
  subject: string;
  customSubject: boolean;
  whatsappUrl: string;
  bodyHtml?: string;
  bodyRefreshed: boolean;
  hasDraft: boolean;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY_PREFIX = "acceptance_email_draft:";

/** Raise this when the template's markup or styles change: an edited body from before no longer fits them. */
const TEMPLATE_VERSION = 3;

export function acceptanceDraftKey(eventId: number): string {
  return `${KEY_PREFIX}${eventId}`;
}

export function defaultAcceptanceSubject(eventName?: string): string {
  return eventName ? `قبول ${eventName}` : "";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds the optional meeting link row injected into `acceptance-template.html`
 * when an event has a valid `http://` or `https://` meeting URL.
 */
export function buildAcceptanceMeetingRow(meetingUrl?: string | null): string {
  const trimmed = meetingUrl?.trim();
  if (!trimmed || !/^https?:\/\/\S+$/i.test(trimmed)) return "";
  const safe = escapeHtml(trimmed);
  return `<tr><td class="pad" style="padding:14px 32px 0"><div class="ink3" style="color:#5F6878;font-size:14px;line-height:1.6">رابط اللقاء</div><div style="font-size:16px;line-height:1.7;word-break:break-all"><a href="${safe}" class="link" style="color:#1967D2;text-decoration:underline" dir="ltr">${safe}</a></div></td></tr>`;
}

export function toEventSnapshot(
  event?: AcceptanceEventSnapshot,
): AcceptanceEventSnapshot | undefined {
  if (!event) return undefined;
  return {
    name: event.name,
    start_datetime: event.start_datetime,
    end_datetime: event.end_datetime,
    ...(event.days ? { days: event.days.map(({ starts_at, ends_at }) => ({ starts_at, ends_at })) } : {}),
    location: event.location,
    meeting_url: event.meeting_url?.trim() || null,
  };
}

export function eventSnapshotsEqual(
  a?: AcceptanceEventSnapshot,
  b?: AcceptanceEventSnapshot,
): boolean {
  if (!a || !b) return false;
  return (
    a.name === b.name &&
    a.start_datetime === b.start_datetime &&
    a.end_datetime === b.end_datetime &&
    JSON.stringify(a.days ?? null) === JSON.stringify(b.days ?? null) &&
    a.location === b.location &&
    (a.meeting_url?.trim() || null) === (b.meeting_url?.trim() || null)
  );
}

/**
 * Reconciles a stored draft with the current event details.
 *
 * - Keeps `whatsappUrl` even if event details changed.
 * - Keeps a custom `subject` if the admin edited it; otherwise uses the current
 *   event's default subject so event renames flow through.
 * - Drops a saved `bodyHtml` when the event's name, time, or location, or the
 *   template itself, changed since the draft was written, flagging `bodyRefreshed` so the dialog can
 *   tell the admin it reloaded the template with the latest details.
 */
export function resolveAcceptanceDraft(
  saved: AcceptanceDraft | null,
  currentEvent?: AcceptanceEventSnapshot,
): ResolvedAcceptanceDraft {
  const defaultSubject = defaultAcceptanceSubject(currentEvent?.name);
  if (!saved) {
    return {
      subject: defaultSubject,
      customSubject: false,
      whatsappUrl: "",
      bodyRefreshed: false,
      hasDraft: false,
    };
  }

  const customSubject = saved.subject !== undefined && saved.subject !== defaultSubject;
  const subject = customSubject ? saved.subject! : defaultSubject;
  const whatsappUrl = saved.whatsappUrl;

  let bodyHtml: string | undefined;
  let bodyRefreshed = false;
  if (saved.bodyHtml !== undefined) {
    const currentSnapshot = toEventSnapshot(currentEvent);
    if (!currentSnapshot || eventSnapshotsEqual(saved.eventSnapshot, currentSnapshot)) {
      bodyHtml = saved.bodyHtml;
    } else {
      bodyRefreshed = true;
    }
  }

  return {
    subject,
    customSubject,
    whatsappUrl,
    ...(bodyHtml !== undefined ? { bodyHtml } : {}),
    bodyRefreshed,
    hasDraft: Boolean(customSubject || whatsappUrl || bodyHtml !== undefined),
  };
}

function isValidEventSnapshot(value: unknown): value is AcceptanceEventSnapshot {
  if (!value || typeof value !== "object") return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.name === "string" &&
    typeof r.start_datetime === "string" &&
    typeof r.end_datetime === "string" &&
    typeof r.location === "string" &&
    (r.meeting_url === undefined || r.meeting_url === null || typeof r.meeting_url === "string")
  );
}

function defaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadAcceptanceDraft(
  eventId: number | undefined,
  storage: StorageLike | null = defaultStorage(),
): AcceptanceDraft | null {
  if (eventId == null || !storage) return null;
  try {
    const raw = storage.getItem(acceptanceDraftKey(eventId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.whatsappUrl !== "string") {
      return null;
    }
    if (record.subject !== undefined && typeof record.subject !== "string") {
      return null;
    }
    if (record.bodyHtml !== undefined && typeof record.bodyHtml !== "string") {
      return null;
    }
    if (record.eventSnapshot !== undefined && !isValidEventSnapshot(record.eventSnapshot)) {
      return null;
    }
    return {
      ...(record.subject !== undefined ? { subject: record.subject } : {}),
      whatsappUrl: record.whatsappUrl,
      ...(record.bodyHtml !== undefined ? { bodyHtml: record.bodyHtml } : {}),
      // A body from an older template loses its snapshot, so it is replaced and the admin is told.
      ...(record.eventSnapshot !== undefined && record.template === TEMPLATE_VERSION
        ? { eventSnapshot: record.eventSnapshot }
        : {}),
    };
  } catch {
    return null;
  }
}

export function saveAcceptanceDraft(
  eventId: number | undefined,
  draft: AcceptanceDraft,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (eventId == null || !storage) return;
  try {
    storage.setItem(acceptanceDraftKey(eventId), JSON.stringify({ ...draft, template: TEMPLATE_VERSION }));
  } catch {
    // Ignore quota or private-browsing storage errors.
  }
}

export function clearAcceptanceDraft(
  eventId: number | undefined,
  storage: StorageLike | null = defaultStorage(),
): void {
  if (eventId == null || !storage) return;
  try {
    storage.removeItem(acceptanceDraftKey(eventId));
  } catch {
    // Ignore storage errors.
  }
}

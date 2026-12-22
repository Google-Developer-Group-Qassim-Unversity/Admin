/**
 * Persists the acceptance email dialog's draft in localStorage, keyed per event,
 * so sending acceptance emails in multiple batches does not wipe the subject,
 * WhatsApp group link, or template edits between opens (GDG-38).
 */

export interface AcceptanceDraft {
  subject: string;
  whatsappUrl: string;
  /** Edited innerHTML of the email body. Omitted until the admin edits the template body. */
  bodyHtml?: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const KEY_PREFIX = "acceptance_email_draft:";

export function acceptanceDraftKey(eventId: number): string {
  return `${KEY_PREFIX}${eventId}`;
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
    if (typeof record.subject !== "string" || typeof record.whatsappUrl !== "string") {
      return null;
    }
    if (record.bodyHtml !== undefined && typeof record.bodyHtml !== "string") {
      return null;
    }
    return {
      subject: record.subject,
      whatsappUrl: record.whatsappUrl,
      ...(record.bodyHtml !== undefined ? { bodyHtml: record.bodyHtml } : {}),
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
    storage.setItem(acceptanceDraftKey(eventId), JSON.stringify(draft));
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

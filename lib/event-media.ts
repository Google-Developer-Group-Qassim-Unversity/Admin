import type { ContentLinkKind } from "./api-types";

export type EventMediaKind = "report" | "photo";

export type CanCheck = (perm: "events.edit" | "events.media_upload", departmentId?: number | null) => boolean;

export const REPORT_EXTENSIONS = [".pdf", ".docx", ".doc", ".pptx", ".ppt", ".xlsx"] as const;
export const PHOTO_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp"] as const;

export const REPORT_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
export const PHOTO_MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export const REPORT_ACCEPT =
  ".pdf,.docx,.doc,.pptx,.ppt,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const PHOTO_ACCEPT = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";

export function isMediaKind(kind: ContentLinkKind): kind is EventMediaKind {
  return kind === "report" || kind === "photo";
}

export function validateEventMediaFile(
  file: { name: string; size: number },
  kind: EventMediaKind,
): { valid: true } | { valid: false; reason: "unsupported" | "too_large" } {
  const lower = file.name.toLowerCase();
  const extensions = kind === "report" ? REPORT_EXTENSIONS : PHOTO_EXTENSIONS;
  const maxBytes = kind === "report" ? REPORT_MAX_BYTES : PHOTO_MAX_BYTES;

  if (!extensions.some((ext) => lower.endsWith(ext))) {
    return { valid: false, reason: "unsupported" };
  }
  if (file.size > maxBytes) {
    return { valid: false, reason: "too_large" };
  }
  return { valid: true };
}

export function buildEventMediaUploadQuery(params: {
  eventId: number;
  kind: EventMediaKind;
  label?: string;
  published?: boolean;
}): string {
  const search = new URLSearchParams();
  search.set("event_id", String(params.eventId));
  search.set("kind", params.kind);
  const trimmedLabel = params.label?.trim();
  if (trimmedLabel) {
    search.set("label", trimmedLabel);
  }
  if (params.published !== undefined) {
    search.set("published", params.published ? "true" : "false");
  }
  return search.toString();
}

export function canUploadEventMedia(
  canCheck: CanCheck,
  departmentId: number | null | undefined,
): boolean {
  return canCheck("events.media_upload") || canCheck("events.edit", departmentId);
}

export function canManageContentKind(
  canCheck: CanCheck,
  departmentId: number | null | undefined,
  kind: ContentLinkKind,
): boolean {
  if (canCheck("events.edit", departmentId)) return true;
  if (isMediaKind(kind)) return canCheck("events.media_upload");
  return false;
}

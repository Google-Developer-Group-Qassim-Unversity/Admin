import type { EventRequestDetail } from "./pipeline-types";

export type EventQrFormat = "png" | "svg";

/**
 * Resolves the public Website link for a submitted pipeline request.
 * Returns `null` while the request is still a draft without an event.
 */
export function getRequestEventUrl(
  request: Pick<EventRequestDetail, "event_url" | "event">,
): string | null {
  const url = request.event_url ?? request.event?.public_url ?? null;
  const trimmed = url?.trim();
  return trimmed && /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function buildEventQrFilename(
  request: Pick<EventRequestDetail, "id" | "event_id">,
  format: EventQrFormat,
): string {
  return `event-${request.event_id ?? request.id}-qr.${format}`;
}

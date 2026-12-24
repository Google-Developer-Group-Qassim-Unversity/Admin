import type { Send } from "./api-types";

const WEEK = 7 * 86_400_000;

/**
 * Sends from the last week with someone still waiting. An event's certificates
 * go only to whoever has none, so a later run that finished clean covers the
 * people an earlier one missed.
 */
export function failedSends(sends: Send[], now = Date.now()): Send[] {
  return sends.filter(
    (send) =>
      (send.failed > 0 || send.status === "failed") &&
      now - Date.parse(send.created_at) < WEEK &&
      !(
        send.kind === "event-certificate" &&
        sends.some((later) => later.kind === send.kind && later.event?.id === send.event?.id && later.id > send.id && later.status === "succeeded")
      ),
  );
}

/** How many people a send missed. One that stopped before it began counts everyone it was for. */
export const recipientsMissed = (send: Send) => send.failed || send.total - send.succeeded;

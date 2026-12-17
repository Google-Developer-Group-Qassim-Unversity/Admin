import type { Tone } from "@/components/najdi";
import type { EventPhase, EventStatus } from "@/lib/api-types";

/**
 * The Events page's lifecycle tabs. They live outside events-content.tsx
 * because page.tsx (a Server Component) reads them too: anything a server file
 * imports from a "use client" module arrives as a client reference, not the
 * value, so `LIFECYCLE_VIEWS.find` would throw and the page would not render.
 */
export type LifecycleView = "all" | "live" | "upcoming" | "drafts" | "ended" | "cancelled";

export const LIFECYCLE_VIEWS: {
  id: LifecycleView;
  tone?: Tone;
  query: { status?: EventStatus; phase?: EventPhase };
}[] = [
  { id: "all", query: {} },
  { id: "live", tone: "green", query: { status: "published", phase: "live" } },
  { id: "upcoming", tone: "indigo", query: { status: "published", phase: "upcoming" } },
  { id: "drafts", tone: "umber", query: { status: "draft" } },
  { id: "ended", tone: "neutral", query: { status: "published", phase: "ended" } },
  { id: "cancelled", tone: "madder", query: { status: "cancelled" } },
];

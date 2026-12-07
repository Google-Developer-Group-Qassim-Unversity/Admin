import { redirect } from "next/navigation";

/** The old event bonus editor: an event's points are on its own Points tab now. */
export default async function EventPointsRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/events/${encodeURIComponent(id)}/points`);
}

import { redirect } from "next/navigation";

/** Publishing moved to the event's first page, and registration to its applicants. Old links land on the first. */
export default async function EventManagePage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/events/${(await params).id}`);
}

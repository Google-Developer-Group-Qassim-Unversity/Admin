import { redirect } from "next/navigation";

/** Points given at an event live on that event's Points tab now. */
export default function FullEventsRedirect() {
  redirect("/events");
}

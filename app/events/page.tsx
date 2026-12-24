import * as React from "react";

import { EventsContent } from "@/app/events/events-content";

export default function EventsPage() {
  // useSearchParams needs a boundary so the page can still prerender.
  return (
    <React.Suspense>
      <EventsContent />
    </React.Suspense>
  );
}

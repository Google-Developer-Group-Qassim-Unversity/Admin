"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { EventForm, eventDaysPayload, type EventFormData } from "@/components/event-form";
import { useApi } from "@/lib/api/client";
import { ApiRequestError, shouldContactSupport } from "@/lib/api/errors";
import { newEventDay } from "@/components/event-days-field";
import { parseLocalDateTime } from "@/lib/utils";
import type { LocationType } from "@/lib/api-types";
import { useTranslations } from "next-intl";

export default function CreateEventPage() {
  const t = useTranslations("createEvent");
  const tc = useTranslations("createCustomEvent");
  const te = useTranslations("events");
  const tl = useTranslations("eventLayout");
  const router = useRouter();
  const api = useApi();
  // The booking page hands over the dates picked there: ?days=2026-10-04,2026-10-07
  const picked = useSearchParams().get("days");
  const initialData = React.useMemo(() => {
    const dates = (picked ?? "").split(",").filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day));
    return dates.length ? { days: dates.map((day) => newEventDay(parseLocalDateTime(`${day}T00:00:00`))) } : undefined;
  }, [picked]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (data: EventFormData) => {
    setIsSubmitting(true);

    try {
      // Extract department_action_id and member_action_id from the composite action
      const department_action_id = data.composite_action[0].id;
      const member_action_id = data.composite_action[1].id;

      const { span, days } = eventDaysPayload(data.days);
      const payload = {
        days,
        event: {
          id: data.event_id ?? null, // Use event_id if selecting existing event
          name: data.name.trim(),
          description: data.description?.trim() || null,
          location_type: data.location_type as LocationType,
          location: data.location,
          ...span,
          status: "draft" as const,
          level: data.level,
          image_url: data.image_url || null,
          is_official: data.is_official ? 1 : 0,
        },
        form_type: data.requireRegistration ? ("registration" as const) : ("none" as const),
        department_action_id: department_action_id,
        member_action_id: member_action_id,
        department_id: data.department_id,
      };

      const created = await api.events.create(payload);
      toast.success(t("createdSuccess"));
      router.push(`/events/${created.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : tc("unexpectedError");
      if (error instanceof ApiRequestError && error.code === "day_banned") {
        toast.error(tc("dayClosed"));
      } else if (shouldContactSupport(error)) {
        toast.error(t("createFailedContactSupport"), {
          description: tc("errorDetail", { message }),
          duration: 10000,
        });
      } else {
        toast.error(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex w-full lg:mx-0 max-w-[1180px] flex-col gap-5">
      <PageHeader title={te("createNew")} description={t("subtitle")} back={{ href: "/events", label: tl("backToEvents") }} />
      <EventForm mode="create" initialData={initialData} onSubmit={handleSubmit} isSubmitting={isSubmitting} />
    </div>
  );
}

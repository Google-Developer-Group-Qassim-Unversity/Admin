"use client";

import * as React from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, Building2, Globe, UserCheck, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionHead } from "@/components/gdg";
import { FormActions } from "@/components/form-actions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { EventDaysField, newEventDay, type EventDayDraft } from "@/components/event-days-field";
import { EventImageUpload } from "@/components/event-image-upload";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEventForm } from "@/hooks/use-create-event-form";
import { useActions, useDepartments } from "@/hooks/use-event";
import { EVENT_LEVELS, type Action, type Department } from "@/lib/api-types";
import { formatLocalDateTime } from "@/lib/utils";
import { isolate } from "@/lib/format";
import { isEventFormOfficialAllowed } from "@/lib/official-event";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { useTranslations } from "next-intl";
import { addDays } from "date-fns";
import { Toggle } from "@/components/ui/toggle";
import { Combobox } from "@/components/ui/combobox";
import { Spinner } from "@/components/ui/spinner";

// Messages come from a translator, so the schema is built per render rather
// than at module scope where `useTranslations` is unavailable.
export const buildEventFormSchema = (t: (key: string) => string) =>
  z.object({
    event_id: z.number().nullable().optional(), // ID of existing event if reusing
    name: z
      .string()
      .min(1, t("nameRequired"))
      .max(100, t("nameTooLong")),
    description: z.string().nullable(),
    location_type: z.enum(["online", "on-site"]),
    location: z.string().min(1, t("locationRequired")),
    days: z
      .array(z.object({ id: z.string().optional(), start: z.date(), end: z.date() }))
      .min(1, t("daysRequired"))
      .refine((days) => new Set(days.map((day) => day.start.toDateString())).size === days.length, t("daysRepeated")),
    is_official: z.boolean(),
    level: z.enum(EVENT_LEVELS),
    /** Create mode only: true requires registration to attend and earn points, false opens it to anyone. */
    requireRegistration: z.boolean(),
    image_url: z.string().nullable(),
    department_id: z.number({ required_error: t("departmentRequired") }),
    composite_action: z.array(z.any()).length(2, t("compositeActionRequired")),
  }).refine(
    (data) => !(data.is_official && !isEventFormOfficialAllowed(data.location_type)),
    {
      path: ["is_official"],
      message: t("officialOnSiteOnly"),
    },
  );

export const eventFormSchema = buildEventFormSchema((key) => key);

export type EventFormData = z.infer<typeof eventFormSchema>;

/** From the first day's start to the last day's end. */
function eventSpan(days: EventDayDraft[]) {
  return {
    start: new Date(Math.min(...days.map((day) => day.start.getTime()))),
    end: new Date(Math.max(...days.map((day) => day.end.getTime()))),
  };
}

/** The days as the API takes them, with the start and end the event itself still carries. */
export function eventDaysPayload(days: EventDayDraft[]) {
  const span = eventSpan(days);
  return {
    span: { start_datetime: formatLocalDateTime(span.start), end_datetime: formatLocalDateTime(span.end) },
    days: days.map((day) => ({ id: day.id ?? null, starts_at: formatLocalDateTime(day.start), ends_at: formatLocalDateTime(day.end) })),
  };
}

export interface EventFormProps {
  mode: "create" | "edit";
  initialData?: Partial<EventFormData>;
  /** Event ID for edit mode (reserved for future use) */
  eventId?: number;
  /** The event's current department, offered even when it is not in the
   * picker's semester list - so editing an old event still saves. */
  extraDepartment?: Department;
  onSubmit: (data: EventFormData) => Promise<void>;
  isSubmitting?: boolean;
  submitButtonText?: string;
  submittingText?: string;
}

export function EventForm({
  mode,
  initialData,
  eventId,
  extraDepartment,
  onSubmit,
  isSubmitting = false,
  submitButtonText,
  submittingText,
}: EventFormProps) {
  const t = useTranslations("eventForm");
  const tv = useTranslations("eventForm.validation");
  const tc = useTranslations("common.fields");
  const te = useTranslations("events");
  const tl = useTranslations("locationToggle");
  const tr = useTranslations("registrationToggle");
  const schema = React.useMemo(() => buildEventFormSchema(tv), [tv]);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<EventFormData>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: {
      event_id: initialData?.event_id ?? null,
      name: initialData?.name ?? "",
      description: initialData?.description ?? null,
      location_type: initialData?.location_type ?? "on-site",
      location: initialData?.location ?? "",
      days: initialData?.days ?? [newEventDay(addDays(new Date(), 1))],
      is_official: initialData?.is_official ?? false,
      level: initialData?.level ?? "beginner",
      requireRegistration: initialData?.requireRegistration ?? true,
      image_url: initialData?.image_url ?? "",
      department_id: initialData?.department_id,
      composite_action: initialData?.composite_action,
    },
  });

  const watchName = watch("name");
  const watchLocationType = watch("location_type");
  const lastDay = eventSpan(watch("days")).end;
  const officialBlockedByOnline = !isEventFormOfficialAllowed(watchLocationType);

  const { isLoadingData, locationOptions } = useEventForm({
    watchName,
    watchLocationType,
    setValue,
  });

  // The department list is the roster of the semester the event's end date
  // falls into (the same semester the event itself is filed under). It
  // refreshes as the end date changes; before a date is typed, today's
  // semester is the sensible default.
  const departmentEndDate = formatLocalDateTime(lastDay).slice(0, 10);

  // Fetch actions and departments
  const { data: actionsData, isLoading: isLoadingActions } = useActions();
  const { data: departments, isLoading: isLoadingDepartments } = useDepartments(departmentEndDate);

  // Keep an option for the event's existing department when it is no longer in
  // the semester's roster (archived or left the semester), labelled as such.
  const departmentOptions = React.useMemo(() => {
    if (extraDepartment && departments && !departments.some((dept) => dept.id === extraDepartment.id)) {
      return [...departments, extraDepartment].sort((a, b) => a.id - b.id);
    }
    return departments;
  }, [departments, extraDepartment]);


  // Get composite actions directly
  const compositeActions = React.useMemo(() => {
    if (!actionsData?.composite_actions) return [];
    return actionsData.composite_actions;
  }, [actionsData]);


  // Helper to find matching composite action for display
  const findCompositeActionValue = (action: Action[] | undefined): string | undefined => {
    if (!action || action.length !== 2) return undefined;
    return JSON.stringify(action);
  };

  const isLoading = isLoadingData || isLoadingActions || isLoadingDepartments;

  const defaultSubmitText = mode === "create" ? t("submit.create") : t("submit.update");
  const defaultSubmittingText = mode === "create" ? t("submit.creating") : t("submit.updating");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Spinner className="size-8" />
      </div>
    );
  }


  if ((!isLoadingDepartments || isLoadingActions) && (!actionsData || !departments)) {
    return (
      <div className="flex items-center justify-center py-10">
        <p className="text-sm text-destructive">
          {t("loadFailed")}
        </p>
      </div>
    );
  }

  if (mode === "edit" && initialData?.department_id == null) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>{t("invalidData.title")}</AlertTitle>
        <AlertDescription>
          {t("invalidData.body")}
          <br /><br />
          <strong>{t("invalidData.contactStrong")}</strong>{t("invalidData.contactRest")}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-[18px]"
    >
      <div className="flex min-w-0 flex-col gap-4 xl:gap-[18px]">
      <Card aria-labelledby="event-form-details" className="space-y-5">
        <SectionHead id="event-form-details" title={t("sections.details")} />
        {/* Event Name */}
        <div className="space-y-2">
          <Label htmlFor="name">{t("fields.name")}</Label>
          <Input
            id="name"
            placeholder={t("fields.namePlaceholder")}
            autoComplete="off"
            enterKeyHint="next"
            dir="auto"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
            {...register("name")}
            className={errors.name ? "border-destructive" : ""}
          />
          {errors.name && (
            <p id="name-error" role="alert" className="text-sm text-destructive">
              {errors.name.message}
            </p>
          )}
        </div>

        {/* Description */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Label htmlFor="description">{tc("description")}</Label>
            <span className="text-ink-3 text-[14px]">{tc("optional")}</span>
          </div>
          <Textarea
            id="description"
            placeholder={t("fields.descriptionPlaceholder")}
            rows={3}
            dir="auto"
            {...register("description")}
          />
        </div>

        {/* Location Type + Location - Side by Side */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Location Type Toggle */}
          <div className="space-y-2">
            <Label>{t("fields.locationType")}</Label>
            <Controller
              name="location_type"
              control={control}
              render={({ field }) => (
                <Toggle
                  label={t("fields.locationType")}
                  value={field.value}
                  options={[
                    { value: "on-site", label: tl("onsite"), icon: Building2 },
                    { value: "online", label: tl("remote"), icon: Globe },
                  ]}
                  onValueChange={(next) => {
                    field.onChange(next);
                    if (!isEventFormOfficialAllowed(next)) {
                      setValue("is_official", false, { shouldDirty: true });
                      clearErrors("is_official");
                    }
                  }}
                />
              )}
            />
          </div>

          {/* Location Selection */}
          <div className="space-y-2">
            <Label htmlFor="location">{t("fields.location")}</Label>
            <Controller
              name="location"
              control={control}
              render={({ field }) => (
                <Combobox
                  id="location"
                  label={t("fields.location")}
                  options={locationOptions.map((place) => ({ value: place, label: place }))}
                  createLabel={(typed) => t("fields.locationCreate", { name: typed })}
                  invalid={!!errors.location}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t("fields.locationPlaceholder")}
                  searchPlaceholder={te("filters.searchLocations")}
                  emptyMessage={t("fields.locationEmpty")}
                />
              )}
            />
            {errors.location && (
              <p role="alert" className="text-sm text-destructive">
                {errors.location.message}
              </p>
            )}
          </div>
        </div>

        {/* Date & Time Range */}
        <div className="space-y-2">
          <Label>{t("fields.dateTime")}</Label>
          <Controller
            name="days"
            control={control}
            render={({ field }) => (
              <EventDaysField value={field.value} onChange={field.onChange} describedBy={errors.days ? "days-error" : undefined} />
            )}
          />
          {errors.days && (
            <p id="days-error" role="alert" className="text-sm text-destructive">
              {errors.days.message ?? errors.days.root?.message}
            </p>
          )}
        </div>

      </Card>
      <Card aria-labelledby="event-form-attendance" className="space-y-5">
        <SectionHead id="event-form-attendance" title={t("sections.attendance")} />
        {/* Registration Requirement (create only - changeable later from Google Form & Publish) */}
        {mode === "create" && (
          <div className="space-y-2">
            <Label>{t("fields.attendanceAccess")}</Label>
            <Controller
              name="requireRegistration"
              control={control}
              render={({ field }) => (
                <Toggle
                  label={t("fields.attendanceAccess")}
                  value={field.value ? "required" : "open"}
                  onValueChange={(value) => field.onChange(value === "required")}
                  options={[
                    { value: "required", label: tr("required"), icon: UserCheck },
                    { value: "open", label: tr("open"), icon: Users },
                  ]}
                  className="sm:w-fit"
                />
              )}
            />
            <p className="text-sm text-ink-2">
              {watch("requireRegistration")
                ? t("registration.requiredHint")
                : t("registration.notRequiredHint")}
            </p>
          </div>
        )}

        {/* Is Official - the whole row is the label, so it is a full-width tap target. */}
        <div className="space-y-1.5">
          <div className="flex min-h-10 items-center gap-3">
            <Controller
              name="is_official"
              control={control}
              render={({ field }) => (
                <Switch
                  id="is_official"
                  checked={field.value}
                  disabled={officialBlockedByOnline && !field.value}
                  onCheckedChange={(checked) => {
                    if (checked && officialBlockedByOnline) return;
                    field.onChange(checked);
                    clearErrors("is_official");
                  }}
                />
              )}
            />
            <Label
              htmlFor="is_official"
              className={`flex-1 py-2 ${officialBlockedByOnline ? "text-ink-2" : "cursor-pointer"}`}
            >
              {t("fields.official")}
            </Label>
          </div>
          {officialBlockedByOnline && (
            <p className="text-ink-2 text-xs">{t("fields.officialOnlineBlocked")}</p>
          )}
          {errors.is_official && (
            <p role="alert" className="text-sm text-destructive">
              {errors.is_official.message}
            </p>
          )}
        </div>

        {/* Department and Composite Action Selection - Side by Side */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Department Selection */}
          <div className="space-y-2">
            <Label htmlFor="department_id">{t("fields.department")}</Label>
            <Controller
              name="department_id"
              control={control}
              render={({ field }) => (
                <Select
                   value={
                     field.value != null ? field.value.toString() : undefined
                   }
                   onValueChange={(value) => field.onChange(parseInt(value, 10))}
                 >
                  <SelectTrigger
                    id="department_id"
                    aria-invalid={!!errors.department_id}
                    aria-describedby={errors.department_id ? "department-error" : undefined}
                    className={`w-full ${errors.department_id ? "border-destructive" : ""}`}
                  >
                    <SelectValue placeholder={t("fields.departmentPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {[["practical", t("fields.departmentSpecialized")], ["administrative", t("fields.departmentAdministrative")] as const].map(
                      ([type, label]) => {
                        const inGroup = departmentOptions?.filter((dept) => dept.type === type) ?? [];
                        if (inGroup.length === 0) return null;
                        return (
                          <SelectGroup key={type}>
                            <SelectLabel>{label}</SelectLabel>
                            {inGroup.map((dept) => (
                              <SelectItem key={dept.id} value={dept.id.toString()}>
                                {extraDepartment?.id === dept.id ? (
                                  t("fields.departmentArchived", { name: isolate(dept.ar_name) })
                                ) : (
                                  <bdi>{dept.ar_name}</bdi>
                                )}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        );
                      }
                    )}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.department_id && (
              <p id="department-error" role="alert" className="text-sm text-destructive">
                {errors.department_id.message}
              </p>
            )}
          </div>

          {/* Composite Action Selection */}
          <div className="space-y-2">
            <Label htmlFor="composite_action">{t("fields.departmentAction")}</Label>
            <Controller
              name="composite_action"
              control={control}
              render={({ field }) => (
                <Select
                  value={findCompositeActionValue(field.value)}
                  onValueChange={(value) => field.onChange(JSON.parse(value))}
                >
                  <SelectTrigger
                    id="composite_action"
                    aria-invalid={!!errors.composite_action}
                    aria-describedby={errors.composite_action ? "composite-action-error" : undefined}
                    className={`w-full ${errors.composite_action ? "border-destructive" : ""}`}
                  >
                    <SelectValue placeholder={t("fields.departmentActionPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {compositeActions.map((action, index) => (
                      <SelectItem key={index} value={JSON.stringify(action)}>
                        {action[0].ar_action_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.composite_action && (
              <p id="composite-action-error" role="alert" className="text-sm text-destructive">
                {errors.composite_action.message}
              </p>
            )}
          </div>
        </div>

      </Card>
      </div>
      {/* The poster beside the fields, where there is room for it. */}
      <Card aria-labelledby="event-form-poster" className="space-y-3 xl:sticky xl:top-24">
        <SectionHead id="event-form-poster" title={t("sections.poster")} />
        {/* Image Upload */}
        <Controller
          name="image_url"
          control={control}
          render={({ field }) => (
            <EventImageUpload
              onChange={field.onChange}
              error={errors.image_url?.message}
              initialValue={initialData?.image_url ?? undefined}
            />
          )}
        />

      </Card>

      {/* Outside the panels, so it can stick to the bottom of the page. */}
      <FormActions className="sm:-mx-6 sm:px-6 xl:col-span-2">
        <Button
          loading={isSubmitting}
          type="submit"
          className="md:min-w-40"
          disabled={isSubmitting}
        >
          {isSubmitting ? submittingText ?? defaultSubmittingText : submitButtonText ?? defaultSubmitText}
        </Button>
      </FormActions>
    </form>
  );
}

import { useAuth } from '@clerk/nextjs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Form, GoogleFormData, FormType } from '@/lib/api-types';
import { useApi } from '@/lib/api/client';
import { ApiRequestError } from '@/lib/api/errors';

// Query keys
export const formKeys = {
  all: ['forms'] as const,
  byEvent: (eventId: number) => [...formKeys.all, 'event', eventId] as const,
};

export const formSchemaKeys = {
  all: ['formSchemas'] as const,
  byFormId: (formId: number) => [...formSchemaKeys.all, formId] as const,
};

// Hooks

/**
 * The event's form. It waits for the session: the backend answers a request
 * with no token too, but leaves out the Google ids and the organizers' emails,
 * and the page would then show an attached form as missing.
 */
export function useFormData(eventId: number) {
  const { isSignedIn } = useAuth();
  const api = useApi();

  return useQuery({
    enabled: isSignedIn === true,
    queryKey: formKeys.byEvent(eventId),
    queryFn: async (): Promise<GoogleFormData | null> => {
      let form: Form;
      try {
        form = await api.forms.forEvent(eventId);
      } catch (error) {
        // No form exists for this event (404) - this is expected
        if (error instanceof ApiRequestError && error.status === 404) return null;
        throw error;
      }

      return {
        id: form.id,
        formType: form.form_type,
        googleFormId: form.google_form_id,
        googleWatchId: form.google_watch_id,
        googleRespondersUrl: form.google_responders_url,
        adminGoogleEmail: form.admin_google_email,
        grantedEmails: form.granted_emails,
        registrationStatus: form.registration_status ?? null,
        effectiveRegistrationStatus: form.effective_registration_status,
        isRegistrationOpen: form.is_registration_open,
      };
    },
  });
}

export function useFormSchema(formId: number | null | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: formSchemaKeys.byFormId(formId ?? 0),
    queryFn: async () => {
      if (!formId) {
        throw new Error('Form ID is required');
      }
      return api.forms.schema(formId);
    },
    enabled: !!formId,
  });
}

/**
 * Copies the template form under the club's own Google account and invites
 * `adminGoogleEmail` as an editor. Idempotent: calling it again for the same
 * event with a different email re-invites without re-copying the form - this
 * is what "request access for a different email" uses.
 */
export function useAttachForm(eventId: number) {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (adminGoogleEmail: string) => api.forms.attach(eventId, adminGoogleEmail),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: formKeys.byEvent(eventId) });
      queryClient.invalidateQueries({ queryKey: ['events', 'detail', String(eventId)] });
      queryClient.invalidateQueries({ queryKey: ['events', 'list'] });
    },
  });
}

export function useUnattachForm(eventId: number) {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.forms.unattach(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: formKeys.byEvent(eventId) });
      queryClient.invalidateQueries({ queryKey: ['events', 'detail', String(eventId)] });
      queryClient.invalidateQueries({ queryKey: ['events', 'list'] });
    },
  });
}

/**
 * Hook to update form type (registration requirement toggle)
 * - Toggle OFF: sets form_type to "none" but preserves Google form data
 * - Toggle ON: sets form_type to "google" if Google form exists, otherwise "registration"
 */
export function useUpdateFormType(eventId: number) {
  const api = useApi();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      formData,
      requireRegistration
    }: {
      formData: GoogleFormData;
      requireRegistration: boolean;
    }) => {
      if (!formData.id) {
        throw new Error('Form ID is required');
      }

      // Determine the target form_type based on toggle state and existing Google data
      let targetFormType: FormType;
      if (!requireRegistration) {
        // Toggling OFF: set to "none" but preserve all Google data
        targetFormType = 'none';
      } else {
        // Toggling ON: check if Google form data exists
        if (formData.googleFormId) {
          // Google form data exists, set to "google"
          targetFormType = 'google';
        } else {
          // No Google form data, set to "registration"
          targetFormType = 'registration';
        }
      }

      return api.forms.update(formData.id, {
        event_id: eventId,
        form_type: targetFormType,
        // Preserve all Google form data regardless of toggle state
        google_form_id: formData.googleFormId,
        google_watch_id: formData.googleWatchId ?? null,
        google_responders_url: formData.googleRespondersUrl ?? null,
        admin_google_email: formData.adminGoogleEmail ?? null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: formKeys.byEvent(eventId) });
      queryClient.invalidateQueries({ queryKey: ['events', 'detail', String(eventId)] });
      queryClient.invalidateQueries({ queryKey: ['events', 'list'] });
    },
  });
}

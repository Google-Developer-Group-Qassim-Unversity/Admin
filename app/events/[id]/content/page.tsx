'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ContentLinkAddDialog } from '@/components/content-link-add-dialog';
import { ContentLinkItem } from '@/components/content-link-item';
import { DriveStorageBadge } from '@/components/drive-storage-badge';
import { EventMediaDropzone } from '@/components/event-media-dropzone';
import { RecordingPickerDialog } from '@/components/recording-picker-dialog';
import { SlidesDropzone } from '@/components/slides-dropzone';
import { CertificatesCard } from '@/components/events/certificates-card';
import { SectionHead } from '@/components/gdg';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';
import { useEventContext } from '@/contexts/event-context';
import { useAccess } from '@/hooks/use-access';
import { useDriveStorageQuota, useEventDetails } from '@/hooks/use-event';
import { ApiRequestError } from '@/lib/api/errors';
import { isEventEnded } from '@/lib/event-lifecycle';
import { canUploadEventMedia, isMediaKind } from '@/lib/event-media';
import type { EventContentLink } from '@/lib/api-types';

/**
 * Closing an event: the certificates it still owes, its recording, then the
 * files and photos people get afterwards. Event editors (`events.edit`) manage
 * every section; Media officers (`events.media_upload`) see theirs first and
 * the rest read-only.
 */
export default function EventContentPage() {
  const t = useTranslations('eventContent');
  const { event } = useEventContext();
  const { can } = useAccess();
  const eventId = event?.id ?? 0;
  const { data: details, isLoading, error, refetch } = useEventDetails(eventId, eventId !== 0);
  const { data: quota, error: quotaError } = useDriveStorageQuota();
  const [driveUnconfiguredOverride, setDriveUnconfiguredOverride] = React.useState(false);

  React.useEffect(() => {
    setDriveUnconfiguredOverride(false);
  }, [event?.id]);

  const isQuotaUnconfigured =
    Boolean(quotaError?.message?.toLowerCase().includes('not configured')) ||
    (quotaError instanceof ApiRequestError && quotaError.status === 503) ||
    (quota != null && !quota.configured);

  const driveConfigured = !isQuotaUnconfigured && !driveUnconfiguredOverride;

  // The details endpoint is the admin's own view: every link, published or not.
  const links: EventContentLink[] = details?.content_links ?? [];
  const slides = links.filter((link) => !isMediaKind(link.kind) && link.kind !== 'recording');
  const recordings = links.filter((link) => link.kind === 'recording');
  const mediaItems = links.filter((link) => isMediaKind(link.kind));

  if (!event) {
    return null;
  }

  const canEditEvent = can('events.edit', event.department_id);
  const canManageMedia = canUploadEventMedia(can, event.department_id);
  const mediaFirst = !canEditEvent && canManageMedia;

  const mediaSection = (
    <Card aria-labelledby="content-media" className="flex min-w-0 flex-col gap-4">
      <SectionHead
               id="content-media"
        title={t('mediaSection')}
        count={mediaItems.length}
        action={
          canManageMedia ? (
            <ContentLinkAddDialog
              eventId={event.id}
              allowedKinds={['report', 'photo']}
              initialKind="report"
              buttonLabel={t('addMediaLink')}
              size="sm"
            />
          ) : undefined
        }
      />

      {canManageMedia && <EventMediaDropzone eventId={event.id} />}

      {mediaItems.length === 0 ? (
        <p className="text-ink-2 text-[15px]">{t('mediaEmpty')}</p>
      ) : (
        <ul className="flex flex-col">
          {mediaItems.map((link) => (
            <ContentLinkItem
              key={link.id}
              eventId={event.id}
              link={link}
              readOnly={!canManageMedia}
            />
          ))}
        </ul>
      )}
    </Card>
  );

  const slidesSection = (
    <Card aria-labelledby="content-slides" className="flex min-w-0 flex-col gap-4">
      <SectionHead
               id="content-slides"
        title={t('slidesSection')}
        count={slides.length}
        action={
          canEditEvent && !driveConfigured ? (
            <ContentLinkAddDialog
              eventId={event.id}
              initialKind="slides"
              buttonLabel={t('addSlideLink')}
              size="sm"
            />
          ) : undefined
        }
      />

      {canEditEvent && !driveConfigured && (
        <Alert className="bg-yellow-soft text-yellow-ink border-transparent">
          <AlertCircle className="size-4 text-yellow-ink" />
          <AlertDescription className="text-yellow-ink text-[13.5px]">
            {t('driveUnconfiguredNotice')}
          </AlertDescription>
        </Alert>
      )}

      {canEditEvent && (
        <SlidesDropzone
          eventId={event.id}
          onDriveUnconfigured={() => setDriveUnconfiguredOverride(true)}
        />
      )}

      {slides.length === 0 ? (
        <p className="text-ink-2 text-[15px]">{t('slidesEmpty')}</p>
      ) : (
        <ul className="flex flex-col">
          {slides.map((link) => (
            <ContentLinkItem key={link.id} eventId={event.id} link={link} readOnly={!canEditEvent} />
          ))}
        </ul>
      )}
    </Card>
  );

  const recordingsSection = (
    <Card aria-labelledby="content-recordings" className="flex min-w-0 flex-col gap-4">
      <SectionHead
               id="content-recordings"
        title={t('recordingsSection')}
        count={recordings.length}
        action={
          canEditEvent ? (
            <div className="flex flex-wrap items-center gap-2">
              <RecordingPickerDialog eventId={event.id} />
              <ContentLinkAddDialog
                eventId={event.id}
                initialKind="recording"
                buttonLabel={t('addRecordingLink')}
                size="sm"
              />
            </div>
          ) : undefined
        }
      />

      {recordings.length === 0 ? (
        <p className="text-ink-2 text-[15px]">{t('recordingsEmpty')}</p>
      ) : (
        <ul className="flex flex-col">
          {recordings.map((link) => (
            <ContentLinkItem key={link.id} eventId={event.id} link={link} readOnly={!canEditEvent} />
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <div className="flex w-full max-w-[960px] flex-col gap-6">
      {event.status === 'published' && isEventEnded(event) && can('emails.event', event.department_id) ? <CertificatesCard eventId={event.id} /> : null}

      {/* Loading, error and empty look nothing alike: a failed call must
          never read as "there are no links here". */}
      {isLoading ? (
        <Skeleton className="h-60 w-full rounded-xl" />
      ) : error ? (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertTitle>{t('loadFailed')}</AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <span>{error.message}</span>
            <Button size="sm" variant="outline" className="w-fit" onClick={() => void refetch()}>
              {t('retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {mediaFirst ? mediaSection : recordingsSection}
          {slidesSection}
          {mediaFirst ? recordingsSection : mediaSection}
          {canEditEvent ? <DriveStorageBadge className="self-start" /> : null}
        </>
      )}
    </div>
  );
}

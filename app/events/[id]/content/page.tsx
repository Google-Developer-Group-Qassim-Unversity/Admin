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
import { EmptyLine, RowsSkeleton, SectionHead } from '@/components/gdg';
import { useEventContext } from '@/contexts/event-context';
import { useAccess } from '@/hooks/use-access';
import { useDriveStorageQuota, useEventDetails } from '@/hooks/use-event';
import { ApiRequestError } from '@/lib/api/errors';
import { canUploadEventMedia, isMediaKind } from '@/lib/event-media';
import type { EventContentLink } from '@/lib/api-types';

/**
 * The Content tab: slides, recordings, and Media's reports & photos for the event.
 * Event editors (`events.edit`) manage all sections; Media officers
 * (`events.media_upload`) manage reports and photos on any event while seeing
 * slides and recordings read-only.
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
    <section aria-labelledby="content-media" className="panel flex min-w-0 flex-col gap-4">
      <SectionHead
        as="h3"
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
        <EmptyLine>{t('mediaEmpty')}</EmptyLine>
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
    </section>
  );

  const slidesSection = (
    <section aria-labelledby="content-slides" className="panel flex min-w-0 flex-col gap-4">
      <SectionHead
        as="h3"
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
        <EmptyLine>{t('slidesEmpty')}</EmptyLine>
      ) : (
        <ul className="flex flex-col">
          {slides.map((link) => (
            <ContentLinkItem key={link.id} eventId={event.id} link={link} readOnly={!canEditEvent} />
          ))}
        </ul>
      )}
    </section>
  );

  const recordingsSection = (
    <section aria-labelledby="content-recordings" className="panel flex min-w-0 flex-col gap-4">
      <SectionHead
        as="h3"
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
        <EmptyLine>{t('recordingsEmpty')}</EmptyLine>
      ) : (
        <ul className="flex flex-col">
          {recordings.map((link) => (
            <ContentLinkItem key={link.id} eventId={event.id} link={link} readOnly={!canEditEvent} />
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <section aria-labelledby="content-title" className="mx-auto flex w-full max-w-4xl flex-col gap-6 lg:mx-0">
      <div className="border-line flex flex-wrap items-end justify-between gap-3 border-b pb-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="content-title" className="text-base font-bold">
            {t('title')}
          </h2>
          <p className="text-ink-2 text-sm">{t('subtitle')}</p>
        </div>
        {canEditEvent && <DriveStorageBadge />}
      </div>

      {/* Loading, error and empty look nothing alike: a failed call must
          never read as "there are no links here". */}
      {isLoading ? (
        <RowsSkeleton rows={3} />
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
      ) : mediaFirst ? (
        <>
          {mediaSection}
          {slidesSection}
          {recordingsSection}
        </>
      ) : (
        <>
          {slidesSection}
          {recordingsSection}
          {mediaSection}
        </>
      )}
    </section>
  );
}

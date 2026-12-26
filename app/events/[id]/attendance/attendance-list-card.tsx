'use client';

import { useMemo } from 'react';
import { Search, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ShapeRow } from '@/components/shapes';
import { SectionHead } from '@/components/gdg';
import { MemberDetailsTrigger, memberInitials } from '@/components/member-details';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type { AttendanceRecord, EventDay } from '@/lib/api-types';
import { useFuzzySearch } from '@/lib/search-utils';
import { useTranslations } from 'next-intl';
import { useFormatters } from '@/lib/format';
import { parseLocalDateTime } from '@/lib/utils';

import { useDayLabels } from './day-labels';

const emptyAttendance: AttendanceRecord[] = [];

interface AttendanceListCardProps {
  days: EventDay[];
  attendanceCount: number;
  attendanceData: AttendanceRecord[] | undefined;
  isLoading: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  selectedDay: string;
  onSelectedDayChange: (day: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
}

export function AttendanceListCard({
  days,
  attendanceCount,
  attendanceData,
  isLoading,
  isFetching,
  onRefresh,
  selectedDay,
  onSelectedDayChange,
  searchQuery,
  onSearchQueryChange,
}: AttendanceListCardProps) {
  const t = useTranslations('attendance.listCard');
  const format = useFormatters();
  const isMultiDay = days.length > 1;
  const labels = useDayLabels(days);
  const dayOptions = useMemo(() => {
    const options: { value: string; label: string }[] = [];
    if (isMultiDay) {
      days.forEach((day) => options.push({ value: day.id, label: labels.get(day.id)! }));
    }
    options.push({ value: 'all', label: t('allDays') });
    if (isMultiDay) {
      options.push({ value: 'exclusive_all', label: t('attendedAllDays') });
    }
    return options;
  }, [days, isMultiDay, labels, t]);

  const filteredAttendance = useFuzzySearch(
    attendanceData ?? emptyAttendance,
    searchQuery,
    ['Member.name', 'Member.uni_id', 'Member.email'],
  );

  const showDaySelect = isMultiDay;

  return (
    <section aria-labelledby="attendance-list" className="panel flex min-w-0 flex-col gap-4">
      <SectionHead
        id="attendance-list"
        title={t('title')}
        count={attendanceCount || undefined}
      />
      <div>
        {/* Phone: search + refresh, then day filter + manage. sm+: one row
            (the wrappers dissolve with `contents`). */}
        <div className="mb-4 flex flex-col gap-2 sm:mb-6">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1 sm:min-w-48">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
              <Input
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                aria-label={t('searchByName')}
                placeholder={t('searchByName')}
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                className="ps-9"
              />
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={onRefresh}
              disabled={isFetching}
              title={t('refresh')}
              aria-label={t('refresh')}
              className="shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            </Button>
          </div>

          {showDaySelect && (
            <Select value={selectedDay} onValueChange={onSelectedDayChange}>
              <SelectTrigger className="w-full" aria-label={t('selectDay')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {dayOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {isLoading ? (
          <ul className="flex flex-col" aria-busy="true" aria-label={t('loading')}>
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="border-line flex min-h-18 items-center gap-3 border-b px-1 py-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="h-4 w-14" />
              </li>
            ))}
          </ul>
        ) : filteredAttendance.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            {searchQuery.trim() ? null : <ShapeRow className="w-40" />}
            <p className="text-[16px] font-bold">{searchQuery.trim() ? t('noMatchSearch') : t('noneYet')}</p>
          </div>
        ) : (
          <>
            {searchQuery.trim() && (
              <p className="mb-3 text-[13px] text-ink-2 tabular">
                {t('showingOf', { shown: filteredAttendance.length, total: attendanceCount })}
              </p>
            )}

            <ul className="flex flex-col">
              {filteredAttendance.map((record) => {
                const member = record.Member;
                const attended = new Set(record.days.map((day) => day.event_day_id));
                const dayNumbers = days.flatMap((day, index) => (attended.has(day.id) ? [index + 1] : []));
                // Null: nobody knows when (rows from before the time was recorded).
                const latestAt = record.days.map((day) => day.recorded_at ?? '').sort().at(-1);
                const latest = latestAt ? parseLocalDateTime(latestAt) : null;

                return (
                  <li key={member.id} className="border-line flex min-h-18 items-center gap-3 border-b px-1 py-3">
                    <span aria-hidden="true" className="bg-green-soft text-green-ink grid size-10 shrink-0 place-items-center rounded-full text-[13px] font-bold">
                      {memberInitials(member.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex text-[16px] font-bold"><MemberDetailsTrigger member={member} className="cut-name truncate" /></p>
                      <p className="truncate text-[13px] text-ink-2">
                        <span className="tabular" dir="ltr">
                          {member.uni_id ?? member.email}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {latest && !Number.isNaN(latest.getTime()) && (
                        <time
                          dateTime={latest.toISOString()}
                          className="tabular text-[13px] text-ink-2"
                        >
                          {format.time(latest)}
                        </time>
                      )}
                      {isMultiDay && dayNumbers.length > 0 && (
                        <div className="flex flex-wrap justify-end gap-1">
                          {dayNumbers.map((dayNum) => (
                            <span
                              key={dayNum}
                              title={labels.get(days[dayNum - 1].id)}
                              className="tabular inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-green-soft px-1.5 text-xs font-bold text-green-ink"
                            >
                              {dayNum}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

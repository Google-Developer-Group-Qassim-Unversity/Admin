'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@clerk/nextjs';
import { QRCodeSVG } from 'qrcode.react';
import { Camera, Check, ChevronDown, Copy, Maximize, QrCode, RefreshCw, Timer } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Toggle } from '@/components/ui/toggle';
import { Card } from '@/components/ui/card';
import { useEventContext } from '@/contexts/event-context';
import type { EventDay } from '@/lib/api-types';
import { bringUp, cn } from '@/lib/utils';

import { CameraScanPanel } from './camera-scan-panel';
import { currentDay } from './day-labels';

interface TokenResponse {
  token: string;
  expiresAt: string;
  attendanceUrl: string;
}

const EXPIRATION_OPTIONS = ['15', '30', '60', '120', '720', '1440'] as const;

function getTokenStorageKey(eventId: number): string {
  return `attendance-token-${eventId}`;
}

function getStoredToken(eventId: number): TokenResponse | null {
  try {
    const key = getTokenStorageKey(eventId);
    const stored = localStorage.getItem(key);
    if (!stored) return null;

    const data = JSON.parse(stored) as TokenResponse;
    if (!data.token || !data.expiresAt || !data.attendanceUrl) {
      return null;
    }

    return data;
  } catch (error) {
    console.error('Error loading stored token:', error);
    return null;
  }
}

function saveToken(eventId: number, tokenData: TokenResponse): void {
  try {
    const key = getTokenStorageKey(eventId);
    localStorage.setItem(key, JSON.stringify(tokenData));
  } catch (error) {
    console.error('Error saving token to localStorage:', error);
  }
}

/** The projector page; it shows whatever name it is given. */
function qrDisplayUrl(url: string, name = '') {
  return `/qr-display?${new URLSearchParams({ url, name })}`;
}

interface QRCodeCardProps {
  eventId: number;
  days: EventDay[];
}

export function QRCodeCard({ eventId, days }: QRCodeCardProps) {
  const { event } = useEventContext();
  const t = useTranslations("attendance.qrCode");
  const { getToken } = useAuth();
  const sectionRef = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<'qr' | 'camera'>('qr');
  const [scanDay, setScanDay] = useState(() => currentDay(days, Date.now()));
  const [expirationMinutes, setExpirationMinutes] = useState('15');
  const [requireAttendanceRegistration, setRequireAttendanceRegistration] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [tokenData, setTokenData] = useState<TokenResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string | null>(null);

  useEffect(() => {
    const storedToken = getStoredToken(eventId);
    if (storedToken) {
      setTokenData(storedToken);
    }
  }, [eventId]);

  const updateTimeRemaining = useCallback(() => {
    if (!tokenData?.expiresAt) {
      setTimeRemaining(null);
      return;
    }

    const expiresAt = new Date(tokenData.expiresAt).getTime();
    const now = Date.now();
    const diff = expiresAt - now;

    if (diff <= 0) {
      setTimeRemaining(t('expired'));
      return;
    }

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    if (hours > 0) {
      setTimeRemaining(t('timeParts.hms', { h: hours, m: minutes, s: seconds }));
    } else if (minutes > 0) {
      setTimeRemaining(t('timeParts.ms', { m: minutes, s: seconds }));
    } else {
      setTimeRemaining(t('timeParts.s', { s: seconds }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenData?.expiresAt]);

  useEffect(() => {
    if (!tokenData) return;

    updateTimeRemaining();
    const interval = setInterval(updateTimeRemaining, 1000);

    return () => clearInterval(interval);
  }, [tokenData, updateTimeRemaining]);

  const handleGenerateToken = async () => {
    setIsGenerating(true);

    try {
      const token = await getToken();
      const response = await fetch('/api/attendance/generate-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({
          eventId,
          expirationMinutes: parseInt(expirationMinutes, 10),
          requireAttendanceRegistration,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || t('generateFailedGeneric'));
      }

      const data: TokenResponse = await response.json();
      setTokenData(data);
      saveToken(eventId, data);
      toast.success(t('tokenGenerated'));
      bringUp(sectionRef.current);

      window.open(qrDisplayUrl(data.attendanceUrl, event?.name), '_blank');
    } catch (error) {
      console.error('Error generating token:', error);
      toast.error(t('generateFailed'), {
        description: error instanceof Error ? error.message : t('unknownError'),
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyLink = async () => {
    if (!tokenData?.attendanceUrl) return;

    try {
      await navigator.clipboard.writeText(tokenData.attendanceUrl);
      setCopied(true);
      toast.success(t('linkCopied'));

      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t('copyFailed'));
    }
  };

  const handleOpenFullscreen = () => {
    if (!tokenData?.attendanceUrl) return;

    window.open(qrDisplayUrl(tokenData.attendanceUrl, event?.name), '_blank');
  };

  const isExpired = timeRemaining === t('expired');

  const live = tokenData && !isExpired;

  return (
    <Card ref={sectionRef} aria-labelledby="attendance-take" className="scroll-mt-20 flex min-w-0 flex-col gap-5">
      <h2 id="attendance-take" className="sr-only">{t('title')}</h2>
      <Toggle
        label={t('modeLabel')}
        value={mode}
        onValueChange={(value) => setMode(value as 'qr' | 'camera')}
        options={[
          { value: 'qr', label: t('modeQr'), icon: QrCode },
          { value: 'camera', label: t('modeCamera'), icon: Camera },
        ]}
      />
      <div className={cn("grid grid-cols-1 sm:grid-cols-2 sm:gap-6", (live || mode === "camera") && "gap-6")}>
        {mode === 'camera' ? (
          <CameraScanPanel eventId={eventId} days={days} selectedDay={scanDay} onDayChange={setScanDay} />
        ) : (
          <>
            <div className="flex flex-col items-center gap-3 empty:hidden">
              {live ? (
                // The code sits on white in both themes: cameras need the contrast.
                <button
                  type="button"
                  onClick={handleOpenFullscreen}
                  aria-label={t('openBig')}
                  className="ring-line focus-visible:outline-ring w-full max-w-[18rem] rounded-3xl bg-white p-3 ring-1 outline-none focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <QRCodeSVG
                    value={tokenData.attendanceUrl}
                    size={240}
                    className="block h-auto w-full"
                    level="H"
                    includeMargin
                    imageSettings={{ src: '/gdg.ico', height: 48, width: 48, excavate: true }}
                  />
                </button>
              ) : (
                <div className="bg-blue-soft text-blue-ink grid aspect-square w-full max-w-[18rem] place-items-center rounded-3xl max-sm:hidden">
                  <QrCode className="size-24" strokeWidth={1.25} aria-hidden="true" />
                </div>
              )}
              {live && timeRemaining ? (
                <p className="text-ink-2 flex items-center gap-1.5 text-[14px]">
                  <Timer className="size-4" aria-hidden="true" />
                  {t('expiresIn')} <span className="tabular text-foreground font-bold">{timeRemaining}</span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="text-[20px] leading-snug font-black text-balance">{t(isExpired ? 'expiredTitle' : live ? 'liveTitle' : 'startTitle')}</h3>
                <p className="text-ink-2 text-[15px] text-pretty">{t(live ? 'liveBody' : 'startBody')}</p>
              </div>
              {live ? (
                <>
                  <Button size="xl" onClick={handleOpenFullscreen}>
                    <Maximize />
                    {t('openBig')}
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleCopyLink} className="flex-1">
                      {copied ? <Check /> : <Copy />}
                      {t(copied ? 'copied' : 'copyLink')}
                    </Button>
                    <Button variant="outline" onClick={handleGenerateToken} disabled={isGenerating} className="flex-1">
                      <RefreshCw className={isGenerating ? 'animate-spin' : undefined} />
                      {t('regenerate')}
                    </Button>
                  </div>
                </>
              ) : (
                <Button size="xl" onClick={handleGenerateToken} disabled={isGenerating}>
                  {isGenerating ? <RefreshCw className="animate-spin" /> : <QrCode />}
                  {t(isGenerating ? 'generating' : 'generate')}
                </Button>
              )}

              <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
                <CollapsibleTrigger asChild>
                  <Button type="button" variant="ghost" size="sm" className="-ms-3">
                    {t('options')}
                    <ChevronDown className={cn('transition-transform motion-reduce:transition-none', advancedOpen && 'rotate-180')} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-4 pt-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="qr-expiration" className="text-[15px] font-bold">{t('expirationTime')}</Label>
                    <Select value={expirationMinutes} onValueChange={setExpirationMinutes}>
                      <SelectTrigger id="qr-expiration" className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EXPIRATION_OPTIONS.map((option) => (
                          <SelectItem key={option} value={option}>
                            {t(`expirationOptions.${option}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Label htmlFor="require-registration" className="text-[15px] font-bold">{t('registration.label')}</Label>
                      <p id="require-registration-help" className="text-ink-2 pt-0.5 text-[14px] text-pretty">{t('registration.help')}</p>
                    </div>
                    <Switch
                      id="require-registration"
                      aria-describedby="require-registration-help"
                      checked={requireAttendanceRegistration}
                      onCheckedChange={setRequireAttendanceRegistration}
                    />
                  </div>
                  {live ? <p className="text-ink-2 text-[14px]">{t('optionsNote')}</p> : null}
                </CollapsibleContent>
              </Collapsible>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

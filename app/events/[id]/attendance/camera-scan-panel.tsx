"use client";

import * as React from "react";
import QrScanner from "qr-scanner";
import { Camera, CameraOff, CheckCircle2, Loader2, Volume2, VolumeX, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EventDay } from "@/lib/api-types";
import { useTranslations } from "next-intl";

import { useDayLabels } from "./day-labels";

import { useScanAttendance } from "@/hooks/use-event";
import { ApiRequestError } from "@/lib/api/errors";
import { isOversizedSig, parseCardQr } from "@/lib/card-qr";
import { bringUp, cn } from "@/lib/utils";

/**
 * A card sitting in front of the camera gets decoded many times a second; ignore repeat decodes
 * of the same code within this window so we don't hammer the API. Kept just past FLASH_VISIBLE_MS
 * so a card held in view re-triggers (green, then yellow on every presentation after) rather than
 * going silent for seconds.
 */
const RESCAN_COOLDOWN_MS = 1200;
/** How long the pass/fail flash stays on screen before the camera is ready to read the next card. */
const FLASH_VISIBLE_MS = 700;
const MAX_LOG_ENTRIES = 8;

interface CameraScanPanelProps {
  eventId: number;
  days: EventDay[];
  selectedDay: string;
  onDayChange: (day: string) => void;
}

type ScanStatus = "marked" | "already_marked" | "error";

interface ScanEntry {
  id: string;
  status: ScanStatus;
  label: string;
}

type Flash = { status: ScanStatus; label: string } | null;

function playBeep(kind: "success" | "warning" | "error") {
  try {
    const AudioContextCtor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioContextCtor();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = kind === "success" ? 880 : kind === "warning" ? 600 : 300;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.22);
    oscillator.onended = () => void ctx.close();
  } catch {
    // Audio feedback is a nicety; scanning must keep working without it.
  }
}

/** Two grid cells (camera box + controls) meant to sit directly inside QRCodeCard's two-column grid. */
export function CameraScanPanel({ eventId, days, selectedDay, onDayChange }: CameraScanPanelProps) {
  const isMultiDay = days.length > 1;
  const t = useTranslations("attendance.scan");
  const labels = useDayLabels(days);

  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const scannerRef = React.useRef<QrScanner | null>(null);
  const busyRef = React.useRef(false);
  const lastScanRef = React.useRef<{ code: string; at: number } | null>(null);
  const mutedRef = React.useRef(false);
  const flashTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isCameraOn, setIsCameraOn] = React.useState(false);
  const [isStarting, setIsStarting] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const [muted, setMuted] = React.useState(false);
  const [entries, setEntries] = React.useState<ScanEntry[]>([]);
  const [flash, setFlash] = React.useState<Flash>(null);

  const scanMutation = useScanAttendance();

  React.useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const showFlash = React.useCallback((next: NonNullable<Flash>) => {
    if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
    setFlash(next);
    flashTimeoutRef.current = setTimeout(() => setFlash(null), FLASH_VISIBLE_MS);
  }, []);

  const addEntry = React.useCallback((entry: Omit<ScanEntry, "id">) => {
    setEntries((prev) => [{ ...entry, id: `${Date.now()}-${Math.random()}` }, ...prev].slice(0, MAX_LOG_ENTRIES));
  }, []);

  const handleDecoded = React.useCallback(
    async (decodedText: string) => {
      // Cards encode `https://gdg-q.com/p/{uuid}?s={sig}`; older ones have no `s` (lib/card-qr.ts).
      const card = parseCardQr(decodedText);
      if (!card) return;
      const { uuid } = card;

      const now = Date.now();
      if (lastScanRef.current?.code === uuid && now - lastScanRef.current.at < RESCAN_COOLDOWN_MS) {
        return;
      }
      if (busyRef.current) return;

      busyRef.current = true;
      lastScanRef.current = { code: uuid, at: now };

      try {
        if (isOversizedSig(card)) {
          throw new ApiRequestError({ message: t("cardSignatureInvalid"), status: 0, code: "card_signature_invalid" });
        }
        const eventDayId = isMultiDay ? selectedDay : undefined;
        const result = await scanMutation.mutateAsync({ eventId, uuid, eventDayId, sig: card.sig });
        const status: ScanStatus = result.status === "marked" ? "marked" : "already_marked";
        if (!mutedRef.current) playBeep(status === "marked" ? "success" : "warning");
        showFlash({ status, label: result.member_name });
        addEntry({ status, label: result.member_name });
      } catch (error) {
        if (!mutedRef.current) playBeep("error");
        const label =
          error instanceof ApiRequestError && error.code === "card_signature_invalid"
            ? t("cardSignatureInvalid")
            : error instanceof ApiRequestError && error.code === "card_signature_required"
              ? t("cardSignatureRequired")
              : error instanceof ApiRequestError && error.isNotFound
                ? t("notFound")
                : error instanceof Error
                  ? error.message
                  : t("notFound");
        showFlash({ status: "error", label });
        addEntry({ status: "error", label });
      } finally {
        busyRef.current = false;
      }
    },
    [addEntry, eventId, isMultiDay, scanMutation, selectedDay, showFlash, t]
  );

  const handleDecodedRef = React.useRef(handleDecoded);
  React.useEffect(() => {
    handleDecodedRef.current = handleDecoded;
  }, [handleDecoded]);

  const stopCamera = React.useCallback(() => {
    scannerRef.current?.stop();
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setIsCameraOn(false);
  }, []);

  const startCamera = React.useCallback(async () => {
    if (!videoRef.current) return;
    setIsStarting(true);
    setFailed(false);
    try {
      const scanner = new QrScanner(
        videoRef.current,
        (result) => {
          void handleDecodedRef.current(result.data);
        },
        {
          preferredCamera: "environment",
          maxScansPerSecond: 10,
          highlightScanRegion: false,
          highlightCodeOutline: false,
          returnDetailedScanResult: true,
        }
      );
      scannerRef.current = scanner;
      await scanner.start();

      // Best-effort continuous autofocus (Chrome/Android exposes this; iOS Safari does not
      // expose any focus control to the web, so this silently no-ops there).
      try {
        const track = (videoRef.current.srcObject as MediaStream | null)?.getVideoTracks()[0];
        await track?.applyConstraints({
          advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
        });
      } catch {
        // Not supported on this browser/device.
      }

      setIsCameraOn(true);
      bringUp(boxRef.current);
    } catch (error) {
      console.error("Camera failed to start:", error);
      setFailed(true);
      scannerRef.current?.destroy();
      scannerRef.current = null;
    } finally {
      setIsStarting(false);
    }
  }, []);

  const toggleCamera = () => {
    if (isCameraOn) {
      stopCamera();
    } else {
      void startCamera();
    }
  };

  React.useEffect(() => {
    return () => {
      stopCamera();
      if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div className="flex flex-col items-center justify-center">
        <div
          ref={boxRef}
          className={cn(
            "relative aspect-square scroll-mt-20 w-full max-w-md overflow-hidden rounded-xl bg-surface-2 rounded-3xl",
            // Until the camera is on there is nothing to aim, so a phone keeps the button on the first screen.
            isCameraOn ? "ring-2 ring-green" : cn("max-sm:aspect-[4/1]", failed ? "bg-red-soft" : "bg-blue-soft")
          )}
        >
          <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />

          {!isCameraOn && !isStarting && (
            <div role={failed ? "alert" : undefined} className={cn("absolute inset-0 flex flex-col items-center justify-center pointer-events-none", failed ? "text-red-ink" : "text-blue-ink")}>
              <Camera className={cn("mb-3 size-14 max-sm:mb-1 max-sm:size-7", failed && "max-sm:hidden")} strokeWidth={1.25} />
              <p className="text-sm text-center text-pretty px-4">{t(failed ? "cameraStartFailed" : "hint")}</p>
            </div>
          )}

          <div
            className={cn(
              "absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 px-4 text-center transition-opacity duration-100",
              flash ? "opacity-100" : "opacity-0 pointer-events-none",
              flash?.status === "marked" && "bg-green text-white",
              flash?.status === "already_marked" && "bg-yellow text-pill-ink",
              flash?.status === "error" && "bg-red text-primary-foreground"
            )}
          >
            {flash?.status === "error" ? (
              <XCircle className="h-12 w-12" />
            ) : (
              <CheckCircle2 className="h-12 w-12" />
            )}
            <p className="text-lg leading-tight font-bold break-words md:text-base" dir="auto">
              {flash?.label}
            </p>
            {flash?.status === "already_marked" && (
              <p className="text-sm opacity-90 md:text-xs">{t("alreadyMarkedLabel")}</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 md:gap-6">
        {isMultiDay && (
          <Select value={selectedDay} onValueChange={onDayChange}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {days.map((day) => (
                <SelectItem key={day.id} value={day.id}>
                  {labels.get(day.id)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Button
          onClick={toggleCamera}
          disabled={isStarting}
          variant={isCameraOn ? "outline" : "default"}
          size="xl"
          className="w-full max-sm:order-first"
        >
          {isStarting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : isCameraOn ? (
            <CameraOff className="h-4 w-4" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          {isCameraOn ? t("stopCamera") : t("startCamera")}
        </Button>

        <Button variant="outline" onClick={() => setMuted((prev) => !prev)} className="w-full">
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          {muted ? t("unmute") : t("mute")}
        </Button>

        <div className="space-y-2 pt-2 md:pt-0">
          {entries.length === 0 ? null : (
            <div className="flex flex-col">
              {entries.map((entry) => (
                <div key={entry.id} className="border-line flex min-h-11 items-center gap-2.5 border-b px-1 py-2 text-sm font-medium">
                  {entry.status === "marked" && <CheckCircle2 className="h-4 w-4 shrink-0 text-green-ink" />}
                  {entry.status === "already_marked" && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-yellow-ink" />
                  )}
                  {entry.status === "error" && <XCircle className="h-4 w-4 shrink-0 text-red-ink" />}
                  <span className="truncate" dir="auto">{entry.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

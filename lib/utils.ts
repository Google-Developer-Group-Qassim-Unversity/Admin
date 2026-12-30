import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Parse datetime string to Date object treating it as local/naive time
 * Strips timezone info to prevent UTC conversion
 * Backend stores times as Saudi Arabia time (UTC+3) without timezone
 * @param dateString - ISO datetime string from API
 * @returns Date object in local timezone
 */
export function parseLocalDateTime(dateString: string): Date {
  // Remove timezone info if present (Z or +HH:MM or -HH:MM)
  const cleanString = dateString.replace(/Z$|([+-]\d{2}:?\d{2})$/, '');
  // Parse as local time (treats it as naive datetime)
  return new Date(cleanString);
}

/**
 * Parse one of the times the server's own clock writes (published, cancelled,
 * reviewed): UTC, but some endpoints leave the zone out, and `new Date` would
 * read that as the reader's own time, three hours early. Times people type (an
 * event's start) are Riyadh time and go through `parseLocalDateTime`.
 */
export function parseUtcDateTime(dateString: string): Date {
  return new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(dateString) ? dateString : `${dateString}Z`);
}

/**
 * Format Date object to naive ISO string (without timezone)
 * Treats the local browser time as Saudi Arabia time (UTC+3)
 * Example: Date object → "2026-02-01T18:00:00"
 * @param date - Date object to format
 * @returns Formatted datetime string without timezone (naive)
 */
export function formatLocalDateTime(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

export function formatBytes(bytes: number, decimals: number = 1): string {
  if (bytes <= 0) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const idx = Math.min(i, sizes.length - 1);
  return `${(bytes / 1024 ** idx).toFixed(idx === 0 ? 0 : decimals)} ${sizes[idx]}`;
}

/** Whether these `YYYY-MM-DD` days run one after another. Days that don't are listed one by one, never shown as a range. */
export function inARow(dates: string[]): boolean {
  return dates.every((d, i) => i === 0 || Date.parse(`${d}T00:00:00Z`) - Date.parse(`${dates[i - 1]}T00:00:00Z`) === 86_400_000);
}

/** On a phone, scrolls what a tap just opened to the top of the screen, after it is drawn. */
export function bringUp(element: HTMLElement | null) {
  if (!element || !window.matchMedia("(width < 40rem)").matches) return;
  requestAnimationFrame(() => element.scrollIntoView({ block: "start", behavior: "smooth" }));
}

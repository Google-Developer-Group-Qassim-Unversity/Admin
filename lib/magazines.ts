import type { CreateMagazinePayload, Magazine, MagazineFile, UpdateMagazinePayload } from "@/lib/api-types";

export const MAX_MAGAZINE_TITLE = 200;
export const MAX_MAGAZINE_DESCRIPTION = 5000;
export const MAX_MAGAZINE_FILE_BYTES = 100 * 1024 * 1024;

export type MagazineDirection = MagazineFile["direction"];

/** What a person fills in. The PDF decides everything else. */
export interface MagazineFormValues {
  title: string;
  description: string;
  publish_date: string;
  is_hidden: boolean;
  /** The page used as the cover. Null keeps the cover image the first issues came with. */
  cover_page: number | null;
  /** Null until someone overrules what the server worked out from the PDF. */
  direction: MagazineDirection | null;
}

export type MagazineFieldError = "title" | "publish_date";

/** Why an upload was refused: ours before sending, or the backend's `code`. */
export type MagazineUploadError =
  | "not_a_pdf"
  | "pdf_locked"
  | "too_many_pages"
  | "file_too_large"
  | "processing_failed"
  | "upload_failed";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BACKEND_REFUSALS = ["not_a_pdf", "pdf_locked", "too_many_pages", "file_too_large"] as const;

export function checkMagazineFile(file: Pick<File, "name" | "size" | "type">): MagazineUploadError | null {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return "not_a_pdf";
  if (file.size > MAX_MAGAZINE_FILE_BYTES) return "file_too_large";
  return null;
}

export function uploadErrorFrom(code: string | undefined): MagazineUploadError {
  return BACKEND_REFUSALS.find((refusal) => refusal === code) ?? "upload_failed";
}

export function emptyMagazineForm(today: string): MagazineFormValues {
  return { title: "", description: "", publish_date: today, is_hidden: false, cover_page: 1, direction: null };
}

export function magazineToForm(magazine: Magazine): MagazineFormValues {
  return {
    title: magazine.title,
    description: magazine.description,
    publish_date: magazine.publish_date,
    is_hidden: magazine.is_hidden,
    cover_page: magazine.cover_page ?? null,
    direction: null,
  };
}

/** The invalid fields, in display order. */
export function validateMagazineForm(values: MagazineFormValues): MagazineFieldError[] {
  const errors: MagazineFieldError[] = [];
  const title = values.title.trim();
  if (!title || title.length > MAX_MAGAZINE_TITLE) errors.push("title");
  if (!DATE_RE.test(values.publish_date)) errors.push("publish_date");
  return errors;
}

function details(values: MagazineFormValues) {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    publish_date: values.publish_date,
    is_hidden: values.is_hidden,
    ...(values.cover_page !== null ? { cover_page: values.cover_page } : {}),
    ...(values.direction !== null ? { direction: values.direction } : {}),
  };
}

export function toCreateMagazinePayload(values: MagazineFormValues, fileId: string): CreateMagazinePayload {
  return { ...details(values), file_id: fileId };
}

/** `fileId` is set when a new PDF takes the place of what the magazine shows now. */
export function toUpdateMagazinePayload(values: MagazineFormValues, fileId?: string): UpdateMagazinePayload {
  return { ...details(values), ...(fileId ? { file_id: fileId } : {}) };
}

/** The small picture for a magazine: its cover page's thumbnail, or the cover image the first issues came with. */
export function magazineCoverUrl(magazine: Magazine, publicSiteUrl: string): string {
  const { file, cover_page: page } = magazine;
  if (file && page) return file.thumbnails[page - 1] ?? magazine.cover_image;
  // The first issues keep their covers inside the website itself.
  if (magazine.cover_image.startsWith("/")) return `${publicSiteUrl.replace(/\/$/, "")}${magazine.cover_image}`;
  return magazine.cover_image;
}

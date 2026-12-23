import type { CreateMagazinePayload, UpdateMagazinePayload } from "@/lib/api-types";

export const MAX_MAGAZINE_TITLE = 200;
export const MAX_MAGAZINE_SLUG = 120;
export const MAX_MAGAZINE_URL = 500;
export const MAX_MAGAZINE_DESCRIPTION = 5000;
export const MAX_MAGAZINE_PAGES = 5000;

export interface MagazineFormValues {
  title: string;
  slug: string;
  description: string;
  pdf_url: string;
  download_url: string;
  cover_image: string;
  publish_date: string;
  pages: string;
  is_hidden: boolean;
}

export type MagazineFieldError =
  | "title"
  | "slug"
  | "description"
  | "pdf_url"
  | "download_url"
  | "cover_image"
  | "publish_date"
  | "pages";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length <= MAX_MAGAZINE_URL && /^https?:\/\/\S+$/i.test(trimmed);
}

export function isValidCoverImage(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length <= MAX_MAGAZINE_URL &&
    (isValidHttpUrl(trimmed) || /^\/\S+$/.test(trimmed))
  );
}

/**
 * Validates magazine form input against Backend's `CreateMagazineRequest` rules.
 * Returns the list of invalid field keys in display order.
 */
export function validateMagazineForm(values: MagazineFormValues): MagazineFieldError[] {
  const errors: MagazineFieldError[] = [];
  const title = values.title.trim();
  if (!title || title.length > MAX_MAGAZINE_TITLE) errors.push("title");

  const slug = values.slug.trim();
  if (slug && (slug.length > MAX_MAGAZINE_SLUG || !SLUG_RE.test(slug))) errors.push("slug");

  if (values.description.trim().length > MAX_MAGAZINE_DESCRIPTION) errors.push("description");

  if (!isValidHttpUrl(values.pdf_url)) errors.push("pdf_url");

  const downloadUrl = values.download_url.trim();
  if (downloadUrl && !isValidHttpUrl(downloadUrl)) errors.push("download_url");

  if (!isValidCoverImage(values.cover_image)) errors.push("cover_image");
  if (!DATE_RE.test(values.publish_date.trim())) errors.push("publish_date");

  const pages = Number(values.pages);
  if (!Number.isInteger(pages) || pages < 1 || pages > MAX_MAGAZINE_PAGES) errors.push("pages");

  return errors;
}

export function toCreateMagazinePayload(values: MagazineFormValues): CreateMagazinePayload {
  const slug = values.slug.trim();
  const downloadUrl = values.download_url.trim();
  return {
    ...(slug ? { slug } : {}),
    title: values.title.trim(),
    description: values.description.trim(),
    pdf_url: values.pdf_url.trim(),
    ...(downloadUrl ? { download_url: downloadUrl } : {}),
    cover_image: values.cover_image.trim(),
    publish_date: values.publish_date.trim(),
    pages: Number(values.pages),
    is_hidden: values.is_hidden,
  };
}

export function toUpdateMagazinePayload(values: MagazineFormValues): UpdateMagazinePayload {
  const slug = values.slug.trim();
  return {
    ...(slug ? { slug } : {}),
    title: values.title.trim(),
    description: values.description.trim(),
    pdf_url: values.pdf_url.trim(),
    // Sending "" clears an existing download_url on PATCH (Backend #85).
    download_url: values.download_url.trim(),
    cover_image: values.cover_image.trim(),
    publish_date: values.publish_date.trim(),
    pages: Number(values.pages),
    is_hidden: values.is_hidden,
  };
}

export function resolveCoverPreviewUrl(coverImage: string, publicSiteUrl: string): string {
  const trimmed = coverImage.trim();
  if (trimmed.startsWith("/")) {
    return `${publicSiteUrl.replace(/\/$/, "")}${trimmed}`;
  }
  return trimmed;
}

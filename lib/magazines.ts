import type { CreateMagazinePayload, UpdateMagazinePayload } from "@/lib/api-types";

export interface MagazineFormValues {
  title: string;
  slug: string;
  description: string;
  pdf_url: string;
  cover_image: string;
  publish_date: string;
  pages: string;
  is_hidden: boolean;
}

export type MagazineFieldError =
  | "title"
  | "slug"
  | "pdf_url"
  | "cover_image"
  | "publish_date"
  | "pages";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

export function isValidCoverImage(value: string): boolean {
  const trimmed = value.trim();
  return isValidHttpUrl(trimmed) || /^\/\S+$/.test(trimmed);
}

/**
 * Validates magazine form input against Backend's `CreateMagazineRequest` rules.
 * Returns the list of invalid field keys in display order.
 */
export function validateMagazineForm(values: MagazineFormValues): MagazineFieldError[] {
  const errors: MagazineFieldError[] = [];
  if (!values.title.trim()) errors.push("title");

  const slug = values.slug.trim();
  if (slug && !SLUG_RE.test(slug)) errors.push("slug");

  if (!isValidHttpUrl(values.pdf_url)) errors.push("pdf_url");
  if (!isValidCoverImage(values.cover_image)) errors.push("cover_image");
  if (!DATE_RE.test(values.publish_date.trim())) errors.push("publish_date");

  const pages = Number(values.pages);
  if (!Number.isInteger(pages) || pages < 1) errors.push("pages");

  return errors;
}

export function toCreateMagazinePayload(values: MagazineFormValues): CreateMagazinePayload {
  const slug = values.slug.trim();
  return {
    ...(slug ? { slug } : {}),
    title: values.title.trim(),
    description: values.description.trim(),
    pdf_url: values.pdf_url.trim(),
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

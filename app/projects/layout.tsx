"use client";

import { notFound } from "next/navigation";

import { useProjectGallerySwitch } from "@/hooks/use-project-gallery";

/** With the gallery switched off in settings, its pages are as missing as any unknown address. */
export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  const { data, isPending } = useProjectGallerySwitch();
  if (isPending) return null;
  if (!data?.enabled) notFound();
  return <>{children}</>;
}

"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { useApi } from "@/lib/api/client";
import { ApiRequestError } from "@/lib/api/errors";
import type { MagazineFile } from "@/lib/api-types";
import { checkMagazineFile, uploadErrorFrom, type MagazineUploadError } from "@/lib/magazines";

const POLL_MS = 700;

export type MagazineUpload =
  | { stage: "idle" }
  // `attempt` tells one picked file from the next, even under the same name.
  | { stage: "sending"; attempt: number; name: string; percent: number }
  | { stage: "processing"; attempt: number; name: string; file: MagazineFile }
  | { stage: "ready"; attempt: number; name: string; file: MagazineFile }
  | { stage: "failed"; attempt: number; name: string; error: MagazineUploadError };

/**
 * One PDF on its way to becoming a magazine: sent, then turned into pages by
 * the backend, which is asked how far it got until it is done.
 */
export function useMagazineUpload() {
  const api = useApi();
  const [sent, setSent] = React.useState<MagazineUpload>({ stage: "idle" });
  // A newer file, or a closed dialog, makes an upload still in the air irrelevant.
  const latest = React.useRef(0);

  const fileId = sent.stage === "processing" ? sent.file.id : null;
  const progress = useQuery({
    queryKey: ["magazines", "file", fileId],
    queryFn: () => api.magazines.file(fileId!),
    enabled: fileId !== null,
    refetchInterval: ({ state }) => (state.data && state.data.status !== "processing" ? false : POLL_MS),
  });

  const start = async (file: File) => {
    const attempt = ++latest.current;
    const refusal = checkMagazineFile(file);
    if (refusal) {
      setSent({ stage: "failed", attempt, name: file.name, error: refusal });
      return;
    }
    setSent({ stage: "sending", attempt, name: file.name, percent: 0 });
    try {
      const uploaded = await api.magazines.uploadFile(file, (percent) => {
        if (latest.current === attempt) setSent({ stage: "sending", attempt, name: file.name, percent });
      });
      if (latest.current === attempt) setSent({ stage: "processing", attempt, name: file.name, file: uploaded });
    } catch (error) {
      if (latest.current !== attempt) return;
      const code = error instanceof ApiRequestError ? error.code : undefined;
      setSent({ stage: "failed", attempt, name: file.name, error: uploadErrorFrom(code) });
    }
  };

  const reset = () => {
    latest.current += 1;
    setSent({ stage: "idle" });
  };

  let upload = sent;
  if (sent.stage === "processing") {
    const file = progress.data ?? sent.file;
    if (file.status === "failed") upload = { ...sent, stage: "failed", error: "processing_failed" };
    else upload = { ...sent, stage: file.status, file };
  }
  return { upload, start, reset };
}

"use client";

import { ByPointer } from "@/components/by-pointer";
import { useTranslations } from "next-intl";
import * as React from "react";
import Image from "next/image";
import { Loader2, Upload, X, ImageIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  FileUpload,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemDelete,
  FileUploadItemMetadata,
  FileUploadItemPreview,
  FileUploadList,
} from "@/components/ui/file-upload";
import { useApi } from "@/lib/api/client";
import { errorMessage, shouldContactSupport } from "@/lib/api/errors";

interface EventImageUploadProps {
  onChange: (url: string | null) => void;
  error?: string;
  /** Initial image URL for edit mode */
  initialValue?: string;
}

export function EventImageUpload({ onChange, error, initialValue }: EventImageUploadProps) {
  const api = useApi();
  const t = useTranslations("eventImage");
  const tf = useTranslations("common.fields");
  const [uploadedFile, setUploadedFile] = React.useState<File | null>(null);
  const [existingImageUrl, setExistingImageUrl] = React.useState<string | null>(initialValue ?? null);
  const [isUploading, setIsUploading] = React.useState(false);

  const displayImageUrl = existingImageUrl?.startsWith('http') ? existingImageUrl : null;

  const handleFileUpload = async (files: File[]) => {
    if (files.length === 0) return;

    const file = files[0];
    setIsUploading(true);

    try {
      const data = await api.uploads.file(file);
      setUploadedFile(file);
      setExistingImageUrl(null); // Clear existing image when new one is uploaded
      onChange(data.url);
      toast.success(t("uploaded"));
    } catch (err) {
      onChange(null);
      if (shouldContactSupport(err)) {
        toast.error(t("uploadFailed"));
      } else {
        toast.error(errorMessage(err, t("uploadFailed")));
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileRemove = () => {
    setUploadedFile(null);
    setExistingImageUrl(null);
    onChange(null);
  };

  const hasImage = uploadedFile || existingImageUrl;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Label>{t("label")}</Label>
        <span className="text-ink-3 text-[14px]">{tf("optional")}</span>
      </div>

      {/* Show existing image preview if no new file uploaded */}
      {existingImageUrl && !uploadedFile && displayImageUrl && (
        <div className="relative rounded-lg border p-3 sm:p-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-surface-2">
              <Image
                src={displayImageUrl}
                alt={t("currentAlt")}
                fill
                className="object-cover"
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-sm text-ink-2">
                <ImageIcon className="h-4 w-4" />
                <span className="truncate">{t("current")}</span>
              </div>
              <p className="text-[13px] text-ink-2 mt-1">
                {t("replaceHint")}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 pointer-coarse:size-11"
              onClick={handleFileRemove}
              aria-label={t("remove")}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <FileUpload
        maxFiles={1}
        maxSize={5 * 1024 * 1024}
        accept="image/*"
        onAccept={handleFileUpload}
        value={uploadedFile ? [uploadedFile] : []}
        onValueChange={(files) => {
          if (files.length === 0 && uploadedFile) {
            // Only clear the uploaded file, not the existing image
            setUploadedFile(null);
            // Restore existing image URL if available
            if (existingImageUrl) {
              onChange(existingImageUrl);
            } else {
              onChange(null);
            }
          }
        }}
      >
        {!uploadedFile && !existingImageUrl && (
          <FileUploadDropzone className="min-h-30 flex-col">
            {isUploading ? (
              <>
                <Loader2 className="h-8 w-8 animate-spin text-ink-2" />
                <p className="mt-2 text-sm text-ink-2">
                  {t("uploading")}
                </p>
              </>
            ) : (
              <>
                <Upload className="h-8 w-8 text-ink-2" />
                <p className="mt-2 text-sm text-ink-2 text-center">
                  <ByPointer mouse={t("dropHint")} touch={t("dropHintTouch")} />
                </p>
                <p className="text-[13px] text-ink-2">
                  {t("sizeHint")}
                </p>
              </>
            )}
          </FileUploadDropzone>
        )}
        
        {/* Show dropzone for replacement when existing image is present */}
        {existingImageUrl && !uploadedFile && (
          <FileUploadDropzone className="min-h-20 flex-col mt-2">
            {isUploading ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-ink-2" />
                <p className="mt-1 text-xs text-ink-2">
                  {t("uploadingShort")}
                </p>
              </>
            ) : (
              <>
                <Upload className="h-6 w-6 text-ink-2" />
                <p className="mt-1 text-[13px] text-ink-2 text-center">
                  <ByPointer mouse={t("dropReplaceHint")} touch={t("dropReplaceHintTouch")} />
                </p>
              </>
            )}
          </FileUploadDropzone>
        )}
        
        <FileUploadList>
          {uploadedFile && (
            <FileUploadItem value={uploadedFile}>
              <FileUploadItemPreview />
              <FileUploadItemMetadata />
              <FileUploadItemDelete asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 pointer-coarse:size-11"
                  aria-label={t("remove")}
                  onClick={() => {
                    setUploadedFile(null);
                    // Restore existing image if available
                    if (existingImageUrl) {
                      onChange(existingImageUrl);
                    } else {
                      onChange(null);
                    }
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </FileUploadItemDelete>
            </FileUploadItem>
          )}
        </FileUploadList>
      </FileUpload>
      {error && (
        <p className="text-sm text-destructive">{error}</p>
      )}
    </div>
  );
}

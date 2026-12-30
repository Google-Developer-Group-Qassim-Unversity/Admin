import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** What went wrong while loading, and a button that tries again. */
export function LoadError({ title, retry, busy }: { title: string; retry: () => void; busy: boolean }) {
  const t = useTranslations("projects");
  const tc = useTranslations("common.actions");
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
        <span>{t("checkConnection")}</span>
        <Button type="button" variant="outline" size="sm" onClick={retry} disabled={busy}>
          {tc("retry")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

"use client";

import * as React from "react";
import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Toggle } from "@/components/ui/toggle";
import { locales, localeLabels, type Locale } from "@/i18n/config";
import { setLocale } from "@/i18n/locale";

function useSwitchLocale() {
  const active = useLocale() as Locale;
  const [pending, startTransition] = React.useTransition();
  const router = useRouter();

  function select(locale: Locale) {
    if (locale === active) return;
    // The locale lives in a cookie, so the action writes it and the refresh
    // re-renders the whole tree - including `dir` and `lang` on <html>.
    startTransition(async () => {
      await setLocale(locale);
      router.refresh();
    });
  }

  return { active, pending, select };
}

export function LanguageToggle() {
  const { active, pending, select } = useSwitchLocale();
  const t = useTranslations("common");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t("switchLanguage")} disabled={pending}>
          <Languages className="h-5 w-5" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {locales.map((locale) => (
          <DropdownMenuCheckboxItem
            key={locale}
            checked={locale === active}
            onCheckedChange={() => select(locale)}
            lang={locale}
          >
            {localeLabels[locale]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The same switch laid out flat, for the mobile "More" sheet. */
export function LanguageSegmented() {
  const { active, pending, select } = useSwitchLocale();
  const t = useTranslations("common");

  return (
    <Toggle
      label={t("switchLanguage")}
      value={active}
      onValueChange={(value) => select(value as Locale)}
      disabled={pending}
      options={locales.map((locale) => ({
        value: locale,
        label: <span lang={locale}>{localeLabels[locale]}</span>,
      }))}
    />
  );
}

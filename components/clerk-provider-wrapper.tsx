"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { arSA } from "@clerk/localizations";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { config } from "@/lib/config";
import type { Locale } from "@/i18n/config";

/**
 * Clerk's own screens (sign-in, the account menu) in the console's
 * colours. Clerk computes shades from these, so they are literal
 * colours rather than our CSS variables; keep them in step with globals.css.
 */
const PALETTE = {
  light: {
    colorPrimary: "#101114",
    colorPrimaryForeground: "#ffffff",
    colorBackground: "#ffffff",
    colorForeground: "#101114",
    colorMutedForeground: "#5f6878",
    colorMuted: "#f0f3f9",
    colorNeutral: "#101114",
    colorInput: "#ffffff",
    colorInputForeground: "#101114",
    colorBorder: "#e3e8f1",
    colorRing: "#1967d2",
    colorDanger: "#c5221f",
    colorSuccess: "#188038",
    colorWarning: "#f9ab00",
    colorShadow: "#101114",
  },
  dark: {
    colorPrimary: "#f4f6fa",
    colorPrimaryForeground: "#101114",
    colorBackground: "#171a20",
    colorForeground: "#f4f6fa",
    colorMutedForeground: "#9aa3b2",
    colorMuted: "#1f232b",
    colorNeutral: "#f4f6fa",
    colorInput: "#0e1014",
    colorInputForeground: "#f4f6fa",
    colorBorder: "#2a2f38",
    colorRing: "#8ab4f8",
    colorDanger: "#f28b82",
    colorSuccess: "#81c995",
    colorWarning: "#fdd663",
    colorShadow: "#000000",
  },
} as const;

export function ClerkProviderWrapper({
  children,
  locale,
}: {
  children: React.ReactNode;
  locale: Locale;
}) {
  const { resolvedTheme } = useTheme();
  const t = useTranslations("signIn");

  // The Clerk application is shared with the member app, so its name would
  // read "GDG-Authentication" here. Say what this page is instead.
  const base = locale === "ar" ? arSA : undefined;
  const localization = {
    ...base,
    formFieldLabel__emailAddress: t("email"),
    formFieldInputPlaceholder__emailAddress: "name@example.com",
    socialButtonsBlockButton: t("google"),
    // Clerk drops to the bare name when the instance has more than one provider.
    socialButtonsBlockButtonManyInView: t("google"),
    signIn: {
      ...base?.signIn,
      start: {
        ...base?.signIn?.start,
        title: t("title"),
        subtitle: t("subtitle"),
        // Shown instead when sign-up is enabled on the Clerk instance.
        titleCombined: t("title"),
        subtitleCombined: t("subtitle"),
      },
    },
  };

  return (
    <ClerkProvider
      publishableKey={config.clerkPublishableKey}
      dynamic
      signInUrl="/sign-in"
      signInFallbackRedirectUrl="/"
      afterSignOutUrl="/sign-in"
      localization={localization}
      appearance={{
        theme: resolvedTheme === "dark" ? dark : undefined,
        variables: {
          ...PALETTE[resolvedTheme === "dark" ? "dark" : "light"],
          borderRadius: "12px",
          fontFamily: "var(--font-ui)",
          fontFamilyButtons: "var(--font-ui)",
        },
        elements: {
          headerTitle: "font-display! text-2xl! font-extrabold!",
          // Clerk draws edges as faint shadows, which vanish on our white card.
          formButtonPrimary: "h-11! rounded-full! bg-primary! bg-none! text-primary-foreground! text-sm! font-bold! shadow-none! after:hidden!",
          socialButtonsBlockButton: "border-line-strong! text-foreground! h-11! rounded-full! border! bg-transparent! shadow-none!",
          socialButtonsBlockButtonText: "text-foreground! text-sm! font-bold!",
          formFieldInput: "border-input! min-h-11! rounded-lg! border! shadow-none!",
          formFieldInput__identifier: "[direction:ltr]!",
          formFieldLabel: "text-foreground! text-sm! font-bold!",
          dividerLine: "bg-line!",
          avatarBox: "rounded-full!",
          userButtonAvatarBox: "rounded-full!",
        },
      }}
    >
      {children}
    </ClerkProvider>
  );
}

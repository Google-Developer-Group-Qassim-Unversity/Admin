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
    colorPrimary: "#14151a",
    colorPrimaryForeground: "#ffffff",
    colorBackground: "#ffffff",
    colorForeground: "#14151a",
    colorMutedForeground: "#586379",
    colorMuted: "#f0f4fc",
    colorNeutral: "#14151a",
    colorInput: "#ffffff",
    colorInputForeground: "#14151a",
    colorBorder: "#e2e9f5",
    colorRing: "#1a66e0",
    colorDanger: "#cf2a20",
    colorSuccess: "#128541",
    colorWarning: "#ffb700",
    colorShadow: "#14151a",
  },
  dark: {
    colorPrimary: "#f4f7ff",
    colorPrimaryForeground: "#14151a",
    colorBackground: "#1a2446",
    colorForeground: "#f4f7ff",
    colorMutedForeground: "#a3b1d2",
    colorMuted: "#243159",
    colorNeutral: "#f4f7ff",
    colorInput: "#1a2446",
    colorInputForeground: "#f4f7ff",
    colorBorder: "#2f3e6c",
    colorRing: "#8ab8ff",
    colorDanger: "#ff8b80",
    colorSuccess: "#6fdc98",
    colorWarning: "#ffd24d",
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
          borderRadius: "14px",
          fontFamily: "var(--font-ui)",
          fontFamilyButtons: "var(--font-ui)",
        },
        elements: {
          headerTitle: "font-display! text-2xl! font-extrabold!",
          // Clerk draws edges as faint shadows, which vanish on our white card.
          formButtonPrimary: "h-11! rounded-lg! bg-primary! bg-none! text-primary-foreground! text-sm! font-bold! shadow-none! after:hidden!",
          socialButtonsBlockButton: "border-line-strong! text-foreground! h-11! rounded-lg! border! bg-transparent! shadow-none!",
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

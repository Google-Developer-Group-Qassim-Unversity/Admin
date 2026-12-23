import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import "./globals.css";

import { ThemeProvider } from "@/components/theme-provider";
import { DirectionProvider } from "@/components/direction-provider";
import { ClerkProviderWrapper } from "@/components/clerk-provider-wrapper";
import { QueryProvider } from "@/lib/query-provider";
import { AppShell } from "@/components/app-shell";
import { Toaster } from "@/components/ui/sonner";
import { getDirection } from "@/i18n/config";
import { getLocale } from "@/i18n/locale";

export const metadata: Metadata = {
  title: "GDG Qassim · Admin",
  description: "Admin dashboard for Score Tracker application",
  icons: {
    icon: "/gdg.ico",
  },
};

// viewport-fit=cover lets the bottom nav and sheets run under the home
// indicator; they pad themselves with env(safe-area-inset-*).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fc" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1014" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const dir = getDirection(locale);

  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        {["GoogleSans-400-700", "Tajawal-500", "Tajawal-700", "Tajawal-800"].map((font) => (
          <link key={font} rel="preload" as="font" type="font/woff2" href={`/fonts/${font}.woff2`} crossOrigin="anonymous" />
        ))}
      </head>
      <body className="antialiased">
        <NextIntlClientProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <ClerkProviderWrapper locale={locale}>
              <DirectionProvider dir={dir}>
                <QueryProvider>
                  <AppShell>{children}</AppShell>
                  <Toaster />
                </QueryProvider>
              </DirectionProvider>
            </ClerkProviderWrapper>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

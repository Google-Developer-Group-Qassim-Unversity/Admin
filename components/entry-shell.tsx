import { useTranslations } from "next-intl";

import { GdgLogo } from "@/components/brand-mark";
import { LanguageToggle } from "@/components/language-toggle";
import { Ribbon } from "@/components/ribbon";
import { ThemeToggle } from "@/components/theme-toggle";

/**
 * The pages before the console: sign-in, and the ones that turn someone away.
 * The brand sits on a dark panel beside the content; on a phone the panel is a
 * short header above it.
 */
export function EntryShell({ children }: { children: React.ReactNode }) {
  const tNav = useTranslations("nav");
  const t = useTranslations("signIn");

  return (
    <main className="max-md:bg-card relative grid min-h-svh md:place-items-center md:p-6">
      <div className="absolute max-md:[&_button]:text-white max-md:[&_button]:hover:bg-white/10 max-md:[&_button]:hover:text-white end-3 top-3 z-10 flex md:end-5 md:top-5">
        <LanguageToggle />
        <ThemeToggle />
      </div>
      <div className="md:bg-card grid w-full grid-rows-[auto_1fr] md:max-w-[980px] md:grid-cols-2 md:grid-rows-1 md:rounded-[32px] md:p-3 md:shadow-[var(--e3)]">
        <section className="relative overflow-hidden bg-[var(--feature)] max-md:rounded-b-4xl md:rounded-[22px]">
          <div className="dark text-foreground flex h-full min-h-56 flex-col justify-between p-5 md:min-h-[560px] md:p-8">
            <Ribbon
              box={[390, 224]}
              stroke={17}
              d="M 420 74 C 330 122, 250 84, 170 96 C 70 112, 52 192, 104 192 C 156 192, 152 112, 96 118 C 48 124, 20 166, -20 206"
              className="absolute inset-0 size-full md:hidden"
            />
            <Ribbon
              box={[460, 560]}
              stroke={30}
              d="M 560 60 C 420 130, 330 210, 220 214 C 96 220, 84 372, 190 372 C 290 372, 286 236, 180 240 C 70 246, 20 330, -40 420"
              className="absolute inset-0 hidden size-full md:block"
            />
            <div className="relative flex items-center gap-3 text-xl font-extrabold">
              <GdgLogo height={27} priority />
              {tNav("brand")}
            </div>
            <div className="relative flex flex-col gap-1">
              <p className="text-[26px] leading-tight font-extrabold md:text-[32px]">{tNav("consoleLabel")}</p>
              <p className="text-ink-2">{t("staffOnly")}</p>
            </div>
          </div>
        </section>
        <section className="flex min-w-0 flex-col md:justify-center">{children}</section>
      </div>
    </main>
  );
}

import { LanguageToggle } from "@/components/language-toggle";
import { GdgLogo } from "@/components/brand-mark";
import { LoopArt } from "@/components/flood-card";
import { ThemeToggle } from "@/components/theme-toggle";

function Toggles() {
  return (
    <div className="absolute end-3 top-3 z-10 flex md:end-5 md:top-5">
      <LanguageToggle />
      <ThemeToggle />
    </div>
  );
}

/**
 * Sign-in: the club's poster, full screen, with the form on a card of its own.
 * The drawing keeps to the far side of the card, and above it on a phone.
 */
export function SignInShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative isolate flex min-h-svh overflow-hidden max-md:items-end md:items-center">
      {/* Yellow in both themes. The card sits beside it, not in it, so it keeps the page's own colours. */}
      <div data-tone="yellow" className="flood absolute inset-0 -z-10">
        <LoopArt className="absolute end-0 top-0 h-[44svh] w-full md:inset-y-0 md:h-full md:w-[56%]" />
        <Toggles />
      </div>
      <section className="bg-card relative m-3 mt-[30svh] w-full min-w-0 rounded-[28px] pt-8 shadow-[var(--e3)] md:m-0 md:ms-[max(2rem,10vw)] md:w-[420px] md:rounded-4xl">
        <GdgLogo height={34} priority className="ms-6 sm:ms-10" />
        {children}
      </section>
    </main>
  );
}

/** The pages that turn someone away: one message in the middle, and the way on. */
export function MessageShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-svh place-items-center px-5 py-20">
      <Toggles />
      <div className="flex w-full max-w-[440px] flex-col items-center text-center">{children}</div>
    </main>
  );
}

import { LanguageToggle } from "@/components/language-toggle";
import { GdgLogo } from "@/components/brand-mark";
import { ShapeTile } from "@/components/shapes";
import { ThemeToggle } from "@/components/theme-toggle";

function Toggles() {
  return (
    <div className="absolute end-3 top-3 z-10 flex md:end-5 md:top-5">
      <LanguageToggle />
      <ThemeToggle />
    </div>
  );
}

/** Sign-in: the form on one side, the club's four shapes on the other, and above it on a phone. */
export function SignInShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-svh max-md:grid-rows-[auto_1fr] md:grid-cols-2">
      <div aria-hidden="true" className="grid grid-cols-4 md:order-last md:grid-cols-2">
        {[4, 5, 6, 7].map((seed) => (
          <ShapeTile key={seed} seed={seed} className="max-md:aspect-square md:h-[50svh]" />
        ))}
      </div>
      <section className="mx-auto flex w-full max-w-[460px] min-w-0 flex-col justify-center max-md:justify-start max-md:pt-10">
        <GdgLogo height={34} priority className="ms-6 sm:ms-10" />
        {children}
      </section>
      <div className="absolute start-3 bottom-3 flex">
        <LanguageToggle />
        <ThemeToggle />
      </div>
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

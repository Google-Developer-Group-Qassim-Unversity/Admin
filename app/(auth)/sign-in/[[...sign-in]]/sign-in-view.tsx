"use client";

import { SignIn } from "@clerk/nextjs";

import { EntryShell } from "@/components/entry-shell";
import { StagingSignIn, StagingSignInFooter } from "@/components/staging-sign-in";

/**
 * The admin app's own sign-in. Clerk's flow runs here, on this origin, rather
 * than bouncing to the member app and back. The catch-all segment carries
 * Clerk's sub-steps (/sign-in/factor-one, /sign-in/sso-callback, ...).
 *
 * The heading text comes from the `signIn` messages, set on the provider
 * (clerk-provider-wrapper.tsx) so it is not the Clerk application's name.
 *
 * Signing in only proves who you are: the middleware still checks the roster
 * afterwards, so there is no sign-up link - staff already have an account.
 *
 * On staging, `staging` swaps Clerk's flow for a redrawn copy of it whose
 * emailed code is always 8888 (lib/staging-sign-in.ts); page.tsx decides, at
 * request time.
 */
export function SignInView({ staging }: { staging: boolean }) {
  return (
    <EntryShell>
      {staging ? (
        <>
          <StagingSignIn />
          <StagingSignInFooter />
        </>
      ) : (
        <SignIn
          routing="path"
          path="/sign-in"
          fallbackRedirectUrl="/"
          appearance={{
            elements: {
              // `!` because Clerk's own styles otherwise win; the shell is the card.
              rootBox: "w-full!",
              cardBox: "w-full! max-w-none! rounded-none! border-0! shadow-none!",
              card: "w-full! rounded-none! border-0! bg-transparent! shadow-none!",
              header: "items-start! text-start!",
              // The panel beside the form already carries the brand.
              logoBox: "hidden!",
              footer: "bg-none! bg-transparent!",
              // Staff never sign up here.
              footerAction: "hidden",
              // Sign in with Apple is for the member app only (no web credentials are set up), so
              // hide the button Clerk adds once Apple is on for the instance. The element key is
              // not documented: verify after the production toggle; a wrong key is a no-op.
              // Clerk splits the row in two when Apple is on, so Google takes the whole of it.
              socialButtons: "grid-cols-1!",
              socialButtonsBlockButton__apple: "hidden!",
              socialButtonsIconButton__apple: "hidden!",
            },
          }}
        />
      )}
    </EntryShell>
  );
}

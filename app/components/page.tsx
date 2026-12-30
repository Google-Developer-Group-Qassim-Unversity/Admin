import { notFound } from "next/navigation";

import { stagingSignIn } from "@/lib/staging-sign-in";

import { ComponentsPage } from "./components-page";

// Rendered per request, like sign-in: STAGING_OTP arrives with the container, after the image is built.
export const dynamic = "force-dynamic";

/** Every shared part in every state. Staging and a local server only: on production there is no such page. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && !stagingSignIn()) notFound();
  return <ComponentsPage />;
}

import { redirect } from "next/navigation";

/** Closing days used to have a page of its own. Old links and emails still lead here. */
export default function DaysPage() {
  redirect("/pipeline");
}

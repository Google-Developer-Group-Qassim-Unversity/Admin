import { redirect } from "next/navigation";

/** Giving points is a sheet on the Points log now; old links open it there. */
export default function CreatePointsRedirect() {
  redirect("/points/log?give=1");
}

import { redirect } from "next/navigation";

export default function CustomPointsRedirect() {
  redirect("/points/log");
}

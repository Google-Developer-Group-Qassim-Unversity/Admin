import { redirect } from "next/navigation";

/** A bonus opens in the Give points sheet on the Points log. */
export default async function BonusRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/points/log?bonus=${encodeURIComponent(id)}`);
}

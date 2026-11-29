import { notFound } from "next/navigation";
import { PeakView } from "@/components/peaks/PeakView";

/** A peak, read-only for the coach. Filmed attempts open the review screen. */
export default async function CoachPeakPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  if (!Number.isInteger(n) || n < 1) notFound();
  return <PeakView number={n} base="/coach/peaks" coach />;
}

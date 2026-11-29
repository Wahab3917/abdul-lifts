import { notFound } from "next/navigation";
import { PeakView } from "@/components/peaks/PeakView";

export default async function PeakPage({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  if (!Number.isInteger(n) || n < 1) notFound();
  return <PeakView number={n} base="/peaks" />;
}

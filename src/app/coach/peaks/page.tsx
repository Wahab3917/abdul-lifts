import { redirect } from "next/navigation";
import { Placeholder } from "@/components/Placeholder";
import { defaultPeakNumber } from "@/components/peaks/PeakView";

/** Opens the next peak (or the latest one), read-only for the coach. */
export default async function CoachPeaksPage() {
  const n = await defaultPeakNumber();
  if (n !== null) redirect(`/coach/peaks/${n}`);
  return <Placeholder title="Peaks" note="No peaks in the plan yet." />;
}

import { connection } from "next/server";
import { DayView } from "@/components/training/DayView";

/** A day of the programme, read-only, for the coach. Tiles open the review screen. */
export default async function CoachDayPage({ params }: { params: Promise<{ sheet: string; n: string }> }) {
  // Signs video links (reads the clock), so it renders per request.
  await connection();
  const { sheet, n } = await params;
  return <DayView sheet={decodeURIComponent(sheet)} n={Number(n)} base="/coach/program" coach />;
}

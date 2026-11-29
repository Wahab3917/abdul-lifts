import { connection } from "next/server";
import { WeekView } from "@/components/training/WeekView";

/** A week of the programme, read-only, for the coach. */
export default async function CoachWeekPage({ params }: { params: Promise<{ sheet: string }> }) {
  await connection();
  const sheet = decodeURIComponent((await params).sheet);
  return <WeekView sheet={sheet} base="/coach/program" coach />;
}

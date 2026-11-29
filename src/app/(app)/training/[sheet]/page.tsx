import { connection } from "next/server";
import { WeekView } from "@/components/training/WeekView";

export default async function WeekPage({ params }: { params: Promise<{ sheet: string }> }) {
  // Reads the clock (sync times, signed video links), so it renders per request.
  await connection();
  const sheet = decodeURIComponent((await params).sheet);
  return <WeekView sheet={sheet} base="/training" />;
}

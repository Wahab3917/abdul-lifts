import { connection } from "next/server";
import { HomeView } from "@/components/HomeView";
import { requireCoach } from "@/lib/auth";

/** Abdul's Home, read-only for the coach, with what's waiting for review. */
export default async function CoachHomePage() {
  // The queue count signs thumbnail links (reads the clock), so it renders per request.
  await connection();
  const coach = await requireCoach();
  return <HomeView coachId={coach.id} />;
}

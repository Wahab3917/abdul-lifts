import { connection } from "next/server";
import { DayView } from "@/components/training/DayView";

type Params = Promise<{ sheet: string; n: string }>;

export default async function DayPage({ params }: { params: Params }) {
  // Reads the clock (signed video links), so it renders per request.
  await connection();
  const { sheet, n } = await params;
  return <DayView sheet={decodeURIComponent(sheet)} n={Number(n)} base="/training" />;
}

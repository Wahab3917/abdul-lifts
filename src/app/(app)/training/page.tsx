import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { getCurrentSheet, getLastSync } from "@/lib/training";
import { timeAgo } from "@/lib/time";
import { SyncButton } from "./SyncButton";

/** Opens the current week, or offers a first sync. */
export default async function TrainingPage() {
  // Reads the clock (sync times, signed video links), so it renders per request.
  await connection();
  const sheet = await getCurrentSheet();
  if (sheet) redirect(`/training/${encodeURIComponent(sheet)}`);

  const last = await getLastSync();
  return (
    <PageContainer>
      <h1 className="font-display mt-8 text-[56px] leading-none font-extrabold uppercase">
        Training
      </h1>
      <p className="text-muted mt-3 text-[15px]">
        No current week yet. Sync the spreadsheet, then pick this week.
      </p>
      <div className="mt-8">
        <SyncButton lastSynced={last?.finished_at ? `Synced ${timeAgo(last.finished_at)}` : null} />
      </div>
    </PageContainer>
  );
}

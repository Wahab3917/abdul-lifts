import "server-only";
import { revalidateTag } from "next/cache";
import { PUBLIC_HOME_TAG } from "@/lib/home-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { downloadSheet } from "./download";
import { parseWorkbook } from "./parse";

export type SyncSummary = {
  weeks: number;
  days: number;
  exercises: number;
  new_exercises: number;
  new_blocks: number;
  deleted: number;
  kept_but_removed: number;
  peaks?: number;
  attempts?: number;
  skipped: string[];
};

export type SyncResult = { ok: true; summary: SyncSummary } | { ok: false; error: string };

/**
 * Download, parse and apply the spreadsheet, logging the run in sync_runs.
 * Callers must check permissions first (lifter, or the cron secret).
 */
export async function runSync(trigger: "manual" | "cron"): Promise<SyncResult> {
  const admin = createAdminClient();
  const { data: run } = await admin
    .from("sync_runs")
    .insert({ trigger })
    .select("id")
    .single();

  const finish = (fields: Record<string, unknown>) =>
    run
      ? admin
          .from("sync_runs")
          .update({ finished_at: new Date().toISOString(), ...fields })
          .eq("id", run.id)
      : Promise.resolve();

  try {
    const parsed = parseWorkbook(await downloadSheet());
    if (parsed.weeks.length === 0) {
      throw new Error("No training tabs found in the spreadsheet. Nothing was changed.");
    }

    const { data, error } = await admin.rpc("sync_apply", { payload: { weeks: parsed.weeks, peaks: parsed.peaks } });
    if (error) throw new Error(error.message);

    const summary = { ...(data as Omit<SyncSummary, "skipped">), skipped: parsed.skipped };
    await finish({ ok: true, summary });
    revalidateTag(PUBLIC_HOME_TAG, "max");
    return { ok: true, summary };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await finish({ ok: false, error: message });
    return { ok: false, error: message };
  }
}

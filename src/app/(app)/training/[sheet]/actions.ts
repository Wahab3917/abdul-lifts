"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireLifter } from "@/lib/auth";
import { PUBLIC_HOME_TAG } from "@/lib/home-data";
import { createClient } from "@/lib/supabase/server";
import { runSync } from "@/lib/sync/run";

export type SyncState = { ok?: string; error?: string } | null;

export async function syncNow(): Promise<SyncState> {
  await requireLifter();
  const result = await runSync("manual");
  revalidatePath("/", "layout");
  if (!result.ok) return { error: `Sync failed: ${result.error}` };

  const s = result.summary;
  const parts = [`${s.weeks} weeks`];
  if (s.new_exercises) parts.push(`${s.new_exercises} new exercises`);
  if (s.new_blocks) parts.push(`${s.new_blocks} new blocks`);
  if (s.kept_but_removed) parts.push(`${s.kept_but_removed} removed rows kept because they have your videos or notes`);
  return { ok: `Synced. ${parts.join(", ")}.` };
}

export async function makeCurrent(sheetName: string) {
  await requireLifter();
  const supabase = await createClient();
  // At most one current week: clear the old one first.
  await supabase.from("weeks").update({ is_current: false }).eq("is_current", true);
  await supabase.from("weeks").update({ is_current: true }).eq("sheet_name", sheetName);
  updateTag(PUBLIC_HOME_TAG);
  revalidatePath("/", "layout");
}

"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireLifter } from "@/lib/auth";
import { PUBLIC_HOME_TAG } from "@/lib/home-data";
import { LIFTS, type Lift } from "@/lib/peaks";
import { createClient } from "@/lib/supabase/server";

export type AttemptResult = { ok: true; attemptId: number } | { ok: false; error: string };

/** The peaks row for "Peak <n>", created if the sheet hasn't made it yet. */
async function peakId(peakNumber: number) {
  const supabase = await createClient();
  const { data: block } = await supabase.from("blocks").select("id, name").eq("kind", "peak").eq("number", peakNumber).maybeSingle();
  if (!block) return null;
  const { data: peak } = await supabase.from("peaks").select("id").eq("block_id", block.id).maybeSingle();
  if (peak) return peak.id as number;
  const { data: created } = await supabase.from("peaks").insert({ block_id: block.id, name: block.name }).select("id").single();
  return (created?.id as number | undefined) ?? null;
}

/** The attempt's row, created when Abdul adds one the sheet doesn't have (e.g. Peak 1). */
export async function ensureAttempt(peakNumber: number, lift: Lift, attempt: number): Promise<AttemptResult> {
  await requireLifter();
  if (!LIFTS.includes(lift) || ![1, 2, 3].includes(attempt)) return { ok: false, error: "That attempt doesn't exist." };
  const pid = await peakId(peakNumber);
  if (!pid) return { ok: false, error: "That peak isn't in the plan." };
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("peak_attempts")
    .select("id")
    .eq("peak_id", pid)
    .eq("lift", lift)
    .eq("attempt", attempt)
    .maybeSingle();
  if (existing) return { ok: true, attemptId: existing.id };
  const { data, error } = await supabase
    .from("peak_attempts")
    .insert({ peak_id: pid, lift, attempt })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: "Couldn't add the attempt. Try again." };
  return { ok: true, attemptId: data.id };
}

export type AttemptInput = {
  kg: string;
  /** Left, head, right: true white, false red, null not set. */
  lights: (boolean | null)[];
  reasons: (string | null)[];
  note: string;
  /** Also send the attempt's video to the coach (only once uploaded). */
  send: boolean;
};

/** Saves what happened on an attempt; with `send`, sends its video to the coach. */
export async function saveAttempt(peakNumber: number, lift: Lift, attempt: number, input: AttemptInput): Promise<AttemptResult> {
  await requireLifter();
  const kgText = input.kg.trim();
  const kg = kgText === "" ? null : Number(kgText);
  if (kg !== null && (!Number.isFinite(kg) || kg < 20 || kg > 500)) return { ok: false, error: "Kg taken should be between 20 and 500, like 100." };
  const set = input.lights.filter((l) => l !== null).length;
  if (set !== 0 && set !== 3) return { ok: false, error: "Set all three lights, or none." };
  const lights = set === 3 ? (input.lights as boolean[]) : null;
  const reasons = lights
    ? lights.map((white, i) => (white ? null : (input.reasons[i] ?? "").trim().slice(0, 40) || null))
    : null;
  const note = input.note.trim();
  if (note.length > 2000) return { ok: false, error: "Keep the note under 2,000 characters." };

  const ensured = await ensureAttempt(peakNumber, lift, attempt);
  if (!ensured.ok) return ensured;

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("peak_attempts")
    .update({ kg: kg === null ? null : Math.round(kg * 10) / 10, lights, red_reasons: reasons })
    .eq("id", ensured.attemptId)
    .select("video_id")
    .single();
  if (error) return { ok: false, error: "Couldn't save. Try again." };

  if (row?.video_id) {
    const { data: video } = await supabase.from("videos").select("uploaded_at, sent_at").eq("id", row.video_id).maybeSingle();
    if (input.send && !video?.uploaded_at) return { ok: false, error: "Wait for the upload to finish, then send it." };
    await supabase
      .from("videos")
      .update({
        lifter_note: note || null,
        ...(input.send && video && !video.sent_at ? { sent_at: new Date().toISOString() } : {}),
      })
      .eq("id", row.video_id);
  }

  revalidatePath("/", "layout");
  // Bests may have changed, and the public home shows them.
  updateTag(PUBLIC_HOME_TAG);
  return ensured;
}

/** Bodyweight at the meet, for the ×bodyweight figures. */
export async function saveBodyweight(peakNumber: number, raw: string): Promise<{ ok: boolean; error?: string }> {
  await requireLifter();
  const kg = raw.trim() === "" ? null : Number(raw);
  if (kg !== null && (!Number.isFinite(kg) || kg < 30 || kg > 300)) return { ok: false, error: "Bodyweight in kg, like 53." };
  const pid = await peakId(peakNumber);
  if (!pid) return { ok: false, error: "That peak isn't in the plan." };
  const supabase = await createClient();
  const { error } = await supabase.from("peaks").update({ bodyweight_kg: kg }).eq("id", pid);
  if (error) return { ok: false, error: "Couldn't save. Try again." };
  revalidatePath("/", "layout");
  updateTag(PUBLIC_HOME_TAG);
  return { ok: true };
}

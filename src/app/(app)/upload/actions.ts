"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireLifter } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { deleteVideos } from "@/lib/videos";

export type DetailsState = { ok?: string; error?: string } | null;

function numberOrNull(raw: FormDataEntryValue | null) {
  const s = String(raw ?? "").trim();
  return s === "" ? null : Number(s);
}

export type SetDetails = {
  videoId: string;
  /** "Squat, top set", for error messages. */
  label: string;
  kg: string;
  reps: string;
  rpe: string;
  note: string;
};

/**
 * Saves every filmed set of a day in one go and sends them all to the coach (each
 * shows up for them once its upload has finished). Stays on the Upload screen.
 */
export async function saveDay(sets: SetDetails[]): Promise<DetailsState> {
  await requireLifter();
  if (sets.length === 0) return { error: "Choose a video first." };

  const rows = [];
  for (const s of sets) {
    const kg = numberOrNull(s.kg);
    const reps = numberOrNull(s.reps);
    const rpe = numberOrNull(s.rpe);
    const note = s.note.trim();
    if (kg !== null && (!Number.isFinite(kg) || kg < 0 || kg > 1000)) return { error: `${s.label}: weight should be in kg, like 75.` };
    if (reps !== null && (!Number.isInteger(reps) || reps < 0 || reps > 100)) return { error: `${s.label}: reps should be a whole number.` };
    if (rpe !== null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10 || (rpe * 2) % 1 !== 0)) {
      return { error: `${s.label}: RPE is 1 to 10, in steps of 0.5.` };
    }
    if (note.length > 2000) return { error: `${s.label}: keep the note under 2,000 characters.` };
    rows.push({ id: s.videoId, kg, reps, rpe, note });
  }

  const supabase = await createClient();
  const { data: existing } = await supabase.from("videos").select("id, sent_at").in("id", rows.map((r) => r.id));
  const sent = new Map((existing ?? []).map((v) => [v.id, v.sent_at]));
  const now = new Date().toISOString();

  for (const r of rows) {
    if (!sent.has(r.id)) continue; // replaced or deleted meanwhile
    const { error } = await supabase
      .from("videos")
      .update({
        actual_kg: r.kg === null ? null : Math.round(r.kg * 10) / 10,
        actual_reps: r.reps,
        actual_rpe: r.rpe,
        lifter_note: r.note || null,
        ...(sent.get(r.id) ? {} : { sent_at: now }),
      })
      .eq("id", r.id);
    if (error) return { error: "Couldn't save. Try again." };
  }

  revalidatePath("/", "layout");
  const n = rows.filter((r) => sent.has(r.id)).length;
  return { ok: n === 1 ? "Saved and sent to coach." : `Saved ${n} sets and sent them to coach.` };
}

/** Deletes a video, its files and its review, then goes back to `done`. */
export async function deleteVideo(videoId: string, done: string) {
  await requireLifter();
  await deleteVideos([videoId]);
  revalidatePath("/", "layout");
  redirect(done);
}

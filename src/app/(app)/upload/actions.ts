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

/**
 * Saves what was lifted and the note for a video. With `send`, also sends it to
 * the coach (they see it once the upload has finished). `done` is where to go after.
 */
export async function saveVideoDetails(
  videoId: string,
  send: boolean,
  done: string | null,
  _prev: DetailsState,
  formData: FormData,
): Promise<DetailsState> {
  await requireLifter();

  const kg = numberOrNull(formData.get("actual_kg"));
  const reps = numberOrNull(formData.get("actual_reps"));
  const rpe = numberOrNull(formData.get("actual_rpe"));
  const note = String(formData.get("lifter_note") ?? "").trim();

  if (kg !== null && (!Number.isFinite(kg) || kg < 0 || kg > 1000)) return { error: "Weight should be in kg, like 75." };
  if (reps !== null && (!Number.isInteger(reps) || reps < 0 || reps > 100)) return { error: "Reps should be a whole number." };
  if (rpe !== null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10 || (rpe * 2) % 1 !== 0)) {
    return { error: "RPE is 1 to 10, in steps of 0.5." };
  }
  if (note.length > 2000) return { error: "Keep the note under 2,000 characters." };

  const supabase = await createClient();
  const { data: video } = await supabase.from("videos").select("id, sent_at").eq("id", videoId).maybeSingle();
  if (!video) return { error: "That video is gone. Upload it again." };

  const { error } = await supabase
    .from("videos")
    .update({
      actual_kg: kg === null ? null : Math.round(kg * 10) / 10,
      actual_reps: reps,
      actual_rpe: rpe,
      lifter_note: note || null,
      ...(send && !video.sent_at ? { sent_at: new Date().toISOString() } : {}),
    })
    .eq("id", videoId);
  if (error) return { error: "Couldn't save. Try again." };

  revalidatePath("/", "layout");
  if (done) redirect(done);
  return { ok: send ? "Sent to coach." : "Saved." };
}

/** Deletes a video, its files and its review, then goes back to `done`. */
export async function deleteVideo(videoId: string, done: string) {
  await requireLifter();
  await deleteVideos([videoId]);
  revalidatePath("/", "layout");
  redirect(done);
}

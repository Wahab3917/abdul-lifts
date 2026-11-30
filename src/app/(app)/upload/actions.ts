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
  kg: string;
  reps: string;
  rpe: string;
  note: string;
};

/**
 * Saves what was lifted and the note for one set's video, and sends it to the coach
 * if it hasn't been sent. Only once the upload has finished, so the coach never gets
 * a set that isn't there yet. Stays on the Upload screen.
 */
export async function saveSet(s: SetDetails): Promise<DetailsState> {
  await requireLifter();

  const kg = numberOrNull(s.kg);
  const reps = numberOrNull(s.reps);
  const rpe = numberOrNull(s.rpe);
  const note = s.note.trim();
  if (kg !== null && (!Number.isFinite(kg) || kg < 0 || kg > 1000)) return { error: "Weight should be in kg, like 75." };
  if (reps !== null && (!Number.isInteger(reps) || reps < 0 || reps > 100)) return { error: "Reps should be a whole number." };
  if (rpe !== null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10 || (rpe * 2) % 1 !== 0)) {
    return { error: "RPE is 1 to 10, in steps of 0.5." };
  }
  if (note.length > 2000) return { error: "Keep the note under 2,000 characters." };

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("videos")
    .select("id, sent_at, uploaded_at")
    .eq("id", s.videoId)
    .maybeSingle();
  if (!video) return { error: "That video is gone. Upload it again." };
  if (!video.uploaded_at) return { error: "Wait for the upload to finish, then send it." };

  const { error } = await supabase
    .from("videos")
    .update({
      actual_kg: kg === null ? null : Math.round(kg * 10) / 10,
      actual_reps: reps,
      actual_rpe: rpe,
      lifter_note: note || null,
      ...(video.sent_at ? {} : { sent_at: new Date().toISOString() }),
    })
    .eq("id", s.videoId);
  if (error) return { error: "Couldn't save. Try again." };

  revalidatePath("/", "layout");
  return { ok: video.sent_at ? "Changes saved." : "Sent to coach." };
}

/** Deletes a video, its files and its review, then goes back to `done`. */
export async function deleteVideo(videoId: string, done: string) {
  await requireLifter();
  await deleteVideos([videoId]);
  revalidatePath("/", "layout");
  // Only back to a page of this app, never to another site.
  redirect(/^\/(?![\/\\])/.test(done) ? done : "/home");
}

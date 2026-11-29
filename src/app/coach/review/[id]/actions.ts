"use server";

import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/auth";
import type { Marker } from "@/lib/reviews";
import { createClient } from "@/lib/supabase/server";

export type ReviewInput = {
  /** Three lights (true = white), or null when the coach didn't judge it like a meet. */
  lights: boolean[] | null;
  technique: number | null;
  tags: string[];
  remark: string;
  nextIdea: string;
  markers: Marker[];
};

export type ReviewResult = { ok: true } | { ok: false; error: string };

/**
 * Saves the coach's review of a set (one per coach and video; sending again updates it).
 * A changed review counts as new for Abdul again.
 */
export async function saveReview(videoId: string, input: ReviewInput): Promise<ReviewResult> {
  const coach = await requireCoach();

  const lights = input.lights;
  if (lights !== null && (!Array.isArray(lights) || lights.length !== 3 || lights.some((l) => typeof l !== "boolean"))) {
    return { ok: false, error: "Set all three lights, or none." };
  }
  const technique = input.technique;
  if (technique !== null && (!Number.isInteger(technique) || technique < 1 || technique > 10)) {
    return { ok: false, error: "Technique is 1 to 10." };
  }
  const tags = [...new Set((input.tags ?? []).map((t) => String(t).trim()).filter(Boolean))];
  if (tags.length > 12 || tags.some((t) => t.length > 30)) return { ok: false, error: "Keep tags short (up to 12)." };
  const remark = String(input.remark ?? "").trim();
  const nextIdea = String(input.nextIdea ?? "").trim();
  if (remark.length > 2000 || nextIdea.length > 2000) return { ok: false, error: "Keep it under 2,000 characters." };

  const supabase = await createClient();
  const { data: video } = await supabase.from("videos").select("id, duration_s").eq("id", videoId).maybeSingle();
  if (!video) return { ok: false, error: "This set isn't available any more." };

  const limit = video.duration_s === null ? 3600 : Number(video.duration_s) + 1;
  const markers = (input.markers ?? [])
    .map((m) => ({ t: Math.round(Number(m.t) * 10) / 10, text: String(m.text ?? "").trim() }))
    .filter((m) => Number.isFinite(m.t))
    .sort((a, b) => a.t - b.t);
  if (markers.length > 30) return { ok: false, error: "Up to 30 markers." };
  if (markers.some((m) => m.t < 0 || m.t > limit || m.text.length > 200)) {
    return { ok: false, error: "A marker is outside the video or too long." };
  }

  const empty = lights === null && technique === null && tags.length === 0 && !remark && !nextIdea && markers.length === 0;
  if (empty) return { ok: false, error: "Add at least one thing: lights, a score, a tag or a remark." };

  const { error } = await supabase.from("reviews").upsert(
    {
      video_id: videoId,
      coach_id: coach.id,
      lights,
      technique,
      tags,
      remark: remark || null,
      next_idea: nextIdea || null,
      markers,
      seen_at: null,
    },
    { onConflict: "video_id,coach_id" },
  );
  if (error) return { ok: false, error: "Couldn't save the review. Try again." };

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Removes the coach's own review of a set; it goes back into the queue. */
export async function deleteReview(videoId: string): Promise<ReviewResult> {
  const coach = await requireCoach();
  const supabase = await createClient();
  const { error } = await supabase.from("reviews").delete().eq("video_id", videoId).eq("coach_id", coach.id);
  if (error) return { ok: false, error: "Couldn't delete the review. Try again." };
  revalidatePath("/", "layout");
  return { ok: true };
}

import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hasR2Env } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import { videoKey } from "@/lib/videos";

/**
 * Starts an upload: creates the video row for a top set, follow-up or meet attempt.
 * The file goes to R2 next (see ./[id]/urls), then ./[id]/complete marks it uploaded.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "lifter") return NextResponse.json({ error: "Only the lifter can upload." }, { status: 403 });
  if (!hasR2Env) return NextResponse.json({ error: "Video storage isn't set up yet." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { exerciseId?: unknown; attemptId?: unknown } | null;
  const supabase = await createClient();
  const id = randomUUID();

  // A meet attempt (Peaks): the video links to the attempt; complete makes it the attempt's video.
  if (body?.attemptId !== undefined) {
    const attemptId = Number(body.attemptId);
    if (!Number.isInteger(attemptId)) return NextResponse.json({ error: "Pick an attempt first." }, { status: 400 });
    const { data: attempt } = await supabase.from("peak_attempts").select("id").eq("id", attemptId).maybeSingle();
    if (!attempt) return NextResponse.json({ error: "That attempt isn't there any more." }, { status: 404 });
    const { error } = await supabase.from("videos").insert({ id, peak_attempt_id: attemptId, r2_key: videoKey(id) });
    if (error) return NextResponse.json({ error: "Couldn't start the upload. Try again." }, { status: 500 });
    return NextResponse.json({ id });
  }

  const exerciseId = Number(body?.exerciseId);
  if (!Number.isInteger(exerciseId)) return NextResponse.json({ error: "Pick a set first." }, { status: 400 });

  const { data: exercise } = await supabase
    .from("exercises")
    .select("id, role, removed_at")
    .eq("id", exerciseId)
    .maybeSingle();
  if (!exercise || exercise.removed_at || exercise.role === "accessory") {
    return NextResponse.json({ error: "That set isn't in the sheet any more." }, { status: 404 });
  }

  const { error } = await supabase.from("videos").insert({ id, exercise_id: exerciseId, r2_key: videoKey(id) });
  if (error) return NextResponse.json({ error: "Couldn't start the upload. Try again." }, { status: 500 });

  return NextResponse.json({ id });
}

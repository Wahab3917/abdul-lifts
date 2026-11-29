import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { hasR2Env } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import { videoKey } from "@/lib/videos";

/**
 * Starts an upload: creates the video row for a top set or follow-up.
 * The file goes to R2 next (see ./[id]/urls), then ./[id]/complete marks it uploaded.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "lifter") return NextResponse.json({ error: "Only the lifter can upload." }, { status: 403 });
  if (!hasR2Env) return NextResponse.json({ error: "Video storage isn't set up yet." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { exerciseId?: unknown } | null;
  const exerciseId = Number(body?.exerciseId);
  if (!Number.isInteger(exerciseId)) return NextResponse.json({ error: "Pick a set first." }, { status: 400 });

  const supabase = await createClient();
  const { data: exercise } = await supabase
    .from("exercises")
    .select("id, role, removed_at")
    .eq("id", exerciseId)
    .maybeSingle();
  if (!exercise || exercise.removed_at || exercise.role === "accessory") {
    return NextResponse.json({ error: "That set isn't in the sheet any more." }, { status: 404 });
  }

  const id = randomUUID();
  const { error } = await supabase.from("videos").insert({ id, exercise_id: exerciseId, r2_key: videoKey(id) });
  if (error) return NextResponse.json({ error: "Couldn't start the upload. Try again." }, { status: 500 });

  return NextResponse.json({ id });
}

import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { headObject } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import { deleteVideos, posterKey } from "@/lib/videos";

/**
 * Marks an upload finished once the file is in R2, then removes any older video
 * for the same set (one video per set; uploading again replaces it).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "lifter") return NextResponse.json({ error: "Only the lifter can upload." }, { status: 403 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { durationS?: unknown; hasPoster?: unknown } | null;
  const duration = Number(body?.durationS);

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("videos")
    .select("id, exercise_id, peak_attempt_id, r2_key")
    .eq("id", id)
    .maybeSingle();
  if (!video) return NextResponse.json({ error: "Upload not found." }, { status: 404 });

  const size = await headObject(video.r2_key);
  if (!size) return NextResponse.json({ error: "The file didn't reach storage. Try again." }, { status: 409 });
  const poster = body?.hasPoster === true && (await headObject(posterKey(id))) ? posterKey(id) : null;

  const { error } = await supabase
    .from("videos")
    .update({
      uploaded_at: new Date().toISOString(),
      duration_s: Number.isFinite(duration) && duration > 0 ? Math.round(duration * 100) / 100 : null,
      poster_key: poster,
    })
    .eq("id", id);
  if (error) return NextResponse.json({ error: "Couldn't save the upload. Try again." }, { status: 500 });

  // A meet attempt: this becomes the attempt's video, and older ones for it go.
  if (video.peak_attempt_id !== null) {
    await supabase.from("peak_attempts").update({ video_id: id }).eq("id", video.peak_attempt_id);
    const { data: others } = await supabase
      .from("videos")
      .select("id")
      .eq("peak_attempt_id", video.peak_attempt_id)
      .neq("id", id);
    await deleteVideos((others ?? []).map((o) => o.id));
  }

  // Replace: everything else filed under this set goes, including failed uploads.
  if (video.exercise_id !== null) {
    const { data: others } = await supabase
      .from("videos")
      .select("id")
      .eq("exercise_id", video.exercise_id)
      .neq("id", id);
    await deleteVideos((others ?? []).map((o) => o.id));
  }

  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}

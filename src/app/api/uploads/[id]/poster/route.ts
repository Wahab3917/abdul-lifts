import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteObject, headObject, presignPut } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";

/**
 * Replaces a missing or black poster with one the lifter's phone drew from the video.
 * `{ step: "url" }` returns a presigned PUT for a new key (a new key, so phones don't
 * keep showing the cached black image); `{ step: "done", key }` checks the file is in
 * R2, points the video at it and removes the old poster.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "lifter") return NextResponse.json({ error: "Only the lifter can do this." }, { status: 403 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { step?: unknown; key?: unknown } | null;

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("videos")
    .select("id, poster_key, uploaded_at")
    .eq("id", id)
    .maybeSingle();
  if (!video?.uploaded_at) return NextResponse.json({ error: "Video not found." }, { status: 404 });

  if (body?.step === "url") {
    const key = `posters/${id}-${Date.now().toString(36)}`;
    return NextResponse.json({ key, url: await presignPut(key, "image/jpeg", 600) });
  }

  if (body?.step === "done") {
    const key = String(body.key ?? "");
    if (!new RegExp(`^posters/${id}-[a-z0-9]+$`).test(key) || !(await headObject(key))) {
      return NextResponse.json({ error: "Poster didn't reach storage." }, { status: 409 });
    }
    const { error } = await supabase.from("videos").update({ poster_key: key }).eq("id", id);
    if (error) return NextResponse.json({ error: "Couldn't save the poster." }, { status: 500 });
    if (video.poster_key && video.poster_key !== key) await deleteObject(video.poster_key);
    revalidatePath("/", "layout");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown step." }, { status: 400 });
}

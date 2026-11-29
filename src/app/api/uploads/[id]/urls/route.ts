import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { presignPut } from "@/lib/r2";
import { createClient } from "@/lib/supabase/server";
import { posterKey, videoKey } from "@/lib/videos";

const VIDEO_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"]);

/** Presigned PUT URLs for the video file and its poster, valid for an hour. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "lifter") return NextResponse.json({ error: "Only the lifter can upload." }, { status: 403 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { contentType?: unknown } | null;
  const contentType = String(body?.contentType ?? "");
  if (!VIDEO_TYPES.has(contentType)) {
    return NextResponse.json({ error: "That file type isn't a video this app can play." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: video } = await supabase.from("videos").select("id, uploaded_at").eq("id", id).maybeSingle();
  if (!video) return NextResponse.json({ error: "Upload not found." }, { status: 404 });
  if (video.uploaded_at) return NextResponse.json({ error: "Already uploaded." }, { status: 409 });

  const [videoUrl, posterUrl] = await Promise.all([
    presignPut(videoKey(id), contentType),
    presignPut(posterKey(id), "image/jpeg"),
  ]);
  return NextResponse.json({ videoUrl, posterUrl });
}

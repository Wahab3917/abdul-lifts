"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isBlankFrame, posterFromUrl } from "@/lib/compress";

// Videos already checked or repaired in this visit, so each is tried once.
const tried = new Set<string>();

/** Separate cache entry from the plain (non-CORS) request the page itself made. */
const corsUrl = (url: string) => `${url}${url.includes("?") ? "&" : "?"}cors=1`;

function posterIsBlank(url: string) {
  return new Promise<boolean>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(isBlankFrame(img));
    img.onerror = () => resolve(false); // can't tell; leave it alone
    img.src = corsUrl(url);
  });
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json() as Promise<T>;
}

/**
 * Lifter screens only. If a video's poster is missing or came out black (some phones
 * hand back empty frames while busy), draw a new one from the stored video on this
 * device and save it. Runs quietly in the background; the page refreshes when done.
 */
export function usePosterRepair(videoId: string | null, posterUrl: string | null, videoUrl: string | null) {
  const router = useRouter();

  useEffect(() => {
    if (!videoId || !videoUrl || tried.has(videoId)) return;
    // Marked before starting and never cancelled: React runs effects twice in
    // development, and cancelling the first run left the repair undone.
    tried.add(videoId);

    void (async () => {
      if (posterUrl && !(await posterIsBlank(posterUrl))) return;
      const jpeg = await posterFromUrl(corsUrl(videoUrl));
      if (!jpeg) return;
      const { key, url } = await postJson<{ key: string; url: string }>(`/api/uploads/${videoId}/poster`, { step: "url" });
      const put = await fetch(url, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: jpeg });
      if (!put.ok) return;
      await postJson(`/api/uploads/${videoId}/poster`, { step: "done", key });
      router.refresh();
    })().catch(() => {
      // Best effort: the thumbnail falls back to a frame of the video anyway.
    });

  }, [videoId, posterUrl, videoUrl, router]);
}

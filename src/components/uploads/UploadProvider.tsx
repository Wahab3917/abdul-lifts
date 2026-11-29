"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { prepareVideo } from "@/lib/compress";

// Uploads run here, above the screens, so they keep going when Abdul moves
// around the app. Closing the tab (or iOS freezing a backgrounded Safari) stops
// them; the beforeunload prompt guards against closing by accident.

export type UploadStage = "starting" | "compressing" | "uploading" | "finishing" | "done" | "failed";

export type Upload = {
  exerciseId: number;
  /** "Deficit deadlift, top set" */
  label: string;
  videoId: string | null;
  stage: UploadStage;
  /** 0 to 1 within the current stage. */
  progress: number;
  error: string | null;
  posterUrl: string | null;
  durationS: number | null;
};

type Ctx = {
  uploads: Upload[];
  start: (file: File, exerciseId: number, label: string) => void;
  dismiss: (exerciseId: number) => void;
};

const UploadContext = createContext<Ctx | null>(null);

export function useUploads() {
  const ctx = useContext(UploadContext);
  if (!ctx) throw new Error("useUploads must be used inside <UploadProvider>");
  return ctx;
}

/** The upload for a set, if one is running or just finished. */
export function useUpload(exerciseId: number | null) {
  const { uploads } = useUploads();
  return exerciseId === null ? null : (uploads.find((u) => u.exerciseId === exerciseId) ?? null);
}

export const isActive = (u: Upload | null) =>
  !!u && u.stage !== "done" && u.stage !== "failed";

/** "Uploading, 64%. You can leave this screen." */
export function uploadStatus(u: Upload) {
  const pct = `${Math.round(u.progress * 100)}%`;
  switch (u.stage) {
    case "starting":
      return "Starting…";
    case "compressing":
      return `Shrinking the video, ${pct}. Keep the app open.`;
    case "uploading":
      return `Uploading, ${pct}. You can leave this screen.`;
    case "finishing":
      return "Finishing…";
    case "done":
      return "Uploaded.";
    case "failed":
      return u.error ?? "Upload didn't finish. Try again.";
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

function putWithProgress(url: string, blob: Blob, contentType: string, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error("Upload failed. Try again.")));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.send(blob);
  });
}

export function UploadProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const posters = useRef<string[]>([]);

  const update = useCallback((exerciseId: number, patch: Partial<Upload>) => {
    setUploads((list) => list.map((u) => (u.exerciseId === exerciseId ? { ...u, ...patch } : u)));
  }, []);

  const start = useCallback(
    (file: File, exerciseId: number, label: string) => {
      setUploads((list) => [
        ...list.filter((u) => u.exerciseId !== exerciseId),
        { exerciseId, label, videoId: null, stage: "starting", progress: 0, error: null, posterUrl: null, durationS: null },
      ]);

      void (async () => {
        try {
          const { id } = await postJson<{ id: string }>("/api/uploads", { exerciseId });
          update(exerciseId, { videoId: id, stage: "compressing" });

          const prepared = await prepareVideo(file, (p) => update(exerciseId, { progress: p }));
          const posterUrl = prepared.poster ? URL.createObjectURL(prepared.poster) : null;
          if (posterUrl) posters.current.push(posterUrl);
          update(exerciseId, { stage: "uploading", progress: 0, posterUrl, durationS: prepared.durationS });

          const urls = await postJson<{ videoUrl: string; posterUrl: string }>(`/api/uploads/${id}/urls`, {
            contentType: prepared.contentType,
          });
          let hasPoster = false;
          if (prepared.poster) {
            hasPoster = await fetch(urls.posterUrl, {
              method: "PUT",
              headers: { "content-type": "image/jpeg" },
              body: prepared.poster,
            }).then((r) => r.ok, () => false);
          }
          await putWithProgress(urls.videoUrl, prepared.blob, prepared.contentType, (p) =>
            update(exerciseId, { progress: p }),
          );

          update(exerciseId, { stage: "finishing", progress: 1 });
          await postJson(`/api/uploads/${id}/complete`, { durationS: prepared.durationS, hasPoster });
          update(exerciseId, { stage: "done" });
          router.refresh();
        } catch (err) {
          update(exerciseId, {
            stage: "failed",
            error: err instanceof Error ? err.message : "Upload didn't finish. Try again.",
          });
          router.refresh();
        }
      })();
    },
    [router, update],
  );

  const dismiss = useCallback((exerciseId: number) => {
    setUploads((list) => list.filter((u) => u.exerciseId !== exerciseId));
  }, []);

  // Ask before closing the tab mid-upload.
  const busy = uploads.some((u) => isActive(u));
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  useEffect(() => () => posters.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const value = useMemo(() => ({ uploads, start, dismiss }), [uploads, start, dismiss]);
  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>;
}

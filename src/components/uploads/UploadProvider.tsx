"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { prepareVideo } from "@/lib/compress";

// Uploads run here, above the screens, so they keep going when Abdul moves
// around the app. Closing the tab (or iOS freezing a backgrounded Safari) stops
// them; the beforeunload prompt guards against closing by accident.

export type UploadStage = "starting" | "waiting" | "compressing" | "uploading" | "finishing" | "done" | "failed";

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
  /** The picked file, playable at once on this phone (before and after the upload). */
  localUrl: string;
};

/** What Abdul typed for a set but hasn't saved yet. Kept as typed (strings). */
export type Draft = { kg: string; reps: string; rpe: string; note: string };

type Ctx = {
  uploads: Upload[];
  start: (file: File, exerciseId: number, label: string) => void;
  dismiss: (exerciseId: number) => void;
  /** Unsaved edits per set. They live here, above the screens, so switching sets,
   *  days or screens never throws them away. */
  drafts: Record<number, Draft>;
  setDraft: (exerciseId: number, draft: Draft) => void;
  clearDrafts: (exerciseIds: number[]) => void;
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
    case "waiting":
      return "Waiting for the other video to shrink. Keep the app open.";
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
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const setDraft = useCallback((exerciseId: number, draft: Draft) => {
    setDrafts((d) => ({ ...d, [exerciseId]: draft }));
  }, []);
  const clearDrafts = useCallback((ids: number[]) => {
    setDrafts((d) => Object.fromEntries(Object.entries(d).filter(([k]) => !ids.includes(Number(k)))));
  }, []);
  // Object URLs (posters, local copies) to free when the app closes.
  const posters = useRef<string[]>([]);
  // Phones have few video decoders: shrinking several videos at once gave black
  // posters and failed conversions. They shrink one at a time; uploads still overlap.
  const compressQueue = useRef<Promise<unknown>>(Promise.resolve());

  const update = useCallback((exerciseId: number, patch: Partial<Upload>) => {
    setUploads((list) => list.map((u) => (u.exerciseId === exerciseId ? { ...u, ...patch } : u)));
  }, []);

  const start = useCallback(
    (file: File, exerciseId: number, label: string) => {
      const localUrl = URL.createObjectURL(file);
      posters.current.push(localUrl);
      setUploads((list) => [
        ...list.filter((u) => u.exerciseId !== exerciseId),
        {
          exerciseId,
          label,
          videoId: null,
          stage: "starting",
          progress: 0,
          error: null,
          posterUrl: null,
          durationS: null,
          localUrl,
        },
      ]);

      void (async () => {
        try {
          const { id } = await postJson<{ id: string }>("/api/uploads", { exerciseId });
          update(exerciseId, { videoId: id, stage: "waiting" });

          const turn = compressQueue.current.then(() => {
            update(exerciseId, { stage: "compressing", progress: 0 });
            return prepareVideo(file, (p) => update(exerciseId, { progress: p }));
          });
          compressQueue.current = turn.catch(() => undefined);
          const prepared = await turn;
          const posterUrl = prepared.poster ? URL.createObjectURL(prepared.poster) : null;
          if (posterUrl) posters.current.push(posterUrl);
          update(exerciseId, { stage: "uploading", progress: 0, posterUrl, durationS: prepared.durationS });

          const urls = await postJson<{ videoUrl: string; posterUrl: string }>(`/api/uploads/${id}/urls`, {
            contentType: prepared.contentType,
          });
          let hasPoster = false;
          // The poster is small but it's what the Day screen shows, so try it twice.
          for (let i = 0; prepared.poster && !hasPoster && i < 2; i++) {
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

  const value = useMemo(
    () => ({ uploads, start, dismiss, drafts, setDraft, clearDrafts }),
    [uploads, start, dismiss, drafts, setDraft, clearDrafts],
  );
  return <UploadContext.Provider value={value}>{children}</UploadContext.Provider>;
}

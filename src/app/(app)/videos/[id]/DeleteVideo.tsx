"use client";

import { useState, useTransition } from "react";
import { Spinner } from "@/components/Form";
import { deleteVideo } from "../../upload/actions";

/** "Delete video", then a second tap to confirm. */
export function DeleteVideo({ videoId, done }: { videoId: string; done: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const link = "text-soft hover:text-chalk flex min-h-11 w-fit items-center gap-2 text-[17px] underline underline-offset-4 active:opacity-70";

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={link}>
        Delete video
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-6">
      <p className="text-[15px]">Delete this video and its review?</p>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(() => deleteVideo(videoId, done))}
        className={link}
      >
        {pending && <Spinner />}
        {pending ? "Deleting…" : "Delete"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className={link}>
        Keep it
      </button>
    </div>
  );
}

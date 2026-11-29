"use client";

import Link from "next/link";
import { exSlot, isActive, uploadStatus, useUpload } from "@/components/uploads/UploadProvider";
import { ReviewBadge } from "@/components/LightsDots";
import { VideoThumb } from "@/components/VideoThumb";
import { usePosterRepair } from "@/components/uploads/usePosterRepair";
import { clock } from "@/lib/time";

type Props = {
  exerciseId: number;
  /** "Top set" / "Follow-up" */
  label: string;
  /** Actual "65 × 2 @ 7" once entered, otherwise the sheet's "65 × 2". */
  line: string;
  video: {
    id: string;
    posterUrl: string | null;
    videoUrl: string | null;
    durationS: number | null;
    /** The coach has reviewed it; `lights` are theirs, if they judged them. */
    reviewed: boolean;
    lights: boolean[] | null;
  } | null;
  unfinishedUpload: boolean;
};

/**
 * One set on the Day screen: its video (or upload progress, or a way to film it), the
 * label and the weight line. The whole thing is one tap target.
 */
export function VideoSlot({ exerciseId, label, line, video, unfinishedUpload }: Props) {
  const upload = useUpload(exSlot(exerciseId));
  const uploading = isActive(upload);
  usePosterRepair(video?.id ?? null, video?.posterUrl ?? null, video?.videoUrl ?? null);
  const tile = "bg-surface relative flex aspect-[9/8] items-center justify-center overflow-hidden rounded-2xl";
  const caption = (
    <>
      <p className="text-muted mt-2.5 text-[15px] leading-tight">{label}</p>
      <p className="font-display mt-0.5 text-[24px] leading-none font-bold">{line}</p>
    </>
  );

  if (uploading && upload) {
    return (
      <div>
        <div className={tile}>
          {upload.posterUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- local preview
            <img src={upload.posterUrl} alt="" className="absolute inset-0 size-full object-cover opacity-40" />
          )}
          <div className="relative w-full px-4">
            <div className="bg-line h-1 overflow-hidden rounded-full">
              <div
                className="bg-chalk h-full transition-[width] duration-300"
                style={{ width: `${Math.round((upload.stage === "uploading" ? upload.progress : 0) * 100)}%` }}
              />
            </div>
            <p className="text-soft mt-2 text-[13px] leading-snug">{uploadStatus(upload).split(".")[0]}.</p>
          </div>
        </div>
        {caption}
      </div>
    );
  }

  if (video) {
    return (
      <Link href={`/videos/${video.id}`} className="group block rounded-2xl active:scale-[0.98]" aria-label={`Play ${label.toLowerCase()}, ${line}`}>
        <div className={tile}>
          <VideoThumb posterUrl={video.posterUrl} videoUrl={video.videoUrl} className="transition-opacity group-hover:opacity-85" />
          <span className="absolute top-2 right-2">
            <ReviewBadge reviewed={video.reviewed} lights={video.lights} />
          </span>
          {video.durationS !== null && (
            <span className="bg-iron/70 absolute bottom-2 left-2 rounded-md px-1.5 py-0.5 text-[14px] font-semibold">
              {clock(video.durationS)}
            </span>
          )}
        </div>
        {caption}
      </Link>
    );
  }

  const failed = unfinishedUpload || upload?.stage === "failed";
  return (
    <Link href={`/upload?set=${exerciseId}`} className="group block rounded-2xl active:scale-[0.98]">
      <div className={`${tile} group-hover:bg-line flex-col gap-1 transition-colors`}>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-muted" aria-hidden="true">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        <span className="text-muted text-[14px]">{failed ? "Upload didn't finish" : "Add video"}</span>
      </div>
      {caption}
    </Link>
  );
}

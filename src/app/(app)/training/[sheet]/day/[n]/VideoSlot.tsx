"use client";

import Link from "next/link";
import { isActive, uploadStatus, useUpload } from "@/components/uploads/UploadProvider";
import { clock } from "@/lib/time";

type Props = {
  exerciseId: number;
  /** "Top set" / "Follow-up" */
  label: string;
  /** Actual "65 × 2 @ 7" once entered, otherwise the sheet's "65 × 2". */
  line: string;
  video: { id: string; posterUrl: string | null; durationS: number | null } | null;
  unfinishedUpload: boolean;
};

/** One set on the Day screen: its video (or upload progress, or a way to film it). */
export function VideoSlot({ exerciseId, label, line, video, unfinishedUpload }: Props) {
  const upload = useUpload(exerciseId);
  const uploading = isActive(upload);
  const tile = "bg-surface relative flex aspect-[9/8] items-center justify-center overflow-hidden rounded-2xl";

  let body: React.ReactNode;
  if (uploading && upload) {
    body = (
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
    );
  } else if (video) {
    body = (
      <Link href={`/videos/${video.id}`} className={`${tile} group active:scale-[0.98]`} aria-label={`Play ${label.toLowerCase()}`}>
        {video.posterUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- signed Worker URL
          <img src={video.posterUrl} alt="" className="absolute inset-0 size-full object-cover transition-opacity group-hover:opacity-85" />
        )}
        {video.durationS !== null && (
          <span className="bg-iron/70 absolute bottom-2 left-2 rounded-md px-1.5 py-0.5 text-[14px] font-semibold">
            {clock(video.durationS)}
          </span>
        )}
      </Link>
    );
  } else {
    const failed = unfinishedUpload || upload?.stage === "failed";
    body = (
      <Link
        href={`/upload?set=${exerciseId}`}
        className={`${tile} hover:bg-line flex-col gap-1 transition-colors active:scale-[0.98]`}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-muted" aria-hidden="true">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        <span className="text-muted text-[14px]">{failed ? "Upload didn't finish" : "Add video"}</span>
      </Link>
    );
  }

  return (
    <div>
      {body}
      <p className="text-muted mt-2 text-[15px]">{label}</p>
      <p className="font-display text-[24px] leading-tight font-bold">{line}</p>
    </div>
  );
}

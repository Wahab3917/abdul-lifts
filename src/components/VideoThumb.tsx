/**
 * A video's thumbnail: the saved poster, or (if the poster never saved) a frame drawn
 * by the browser from half a second into the video itself. Fills its parent.
 */
export function VideoThumb({
  posterUrl,
  videoUrl,
  className = "",
}: {
  posterUrl: string | null;
  videoUrl: string | null;
  className?: string;
}) {
  const cls = `absolute inset-0 size-full object-cover ${className}`;
  if (posterUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- signed Worker URL or a local blob
    return <img src={posterUrl} alt="" className={cls} />;
  }
  if (videoUrl) {
    return (
      <video
        src={`${videoUrl}#t=0.5`}
        preload="metadata"
        muted
        playsInline
        tabIndex={-1}
        aria-hidden="true"
        className={`pointer-events-none ${cls}`}
      />
    );
  }
  return null;
}

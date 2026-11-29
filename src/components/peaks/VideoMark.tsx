/** Small play mark for an attempt that has a video (filmed and uploaded). */
export function VideoMark({ className = "" }: { className?: string }) {
  return (
    <span className={`bg-iron/70 text-chalk flex size-6 items-center justify-center rounded-full ${className}`} role="img" aria-label="Has video">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M7 4v16l13-8z" />
      </svg>
    </span>
  );
}

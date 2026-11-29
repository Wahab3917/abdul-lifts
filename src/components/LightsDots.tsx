/** A review's three lights as small dots: chalk for white, red for red. Nothing if unset. */
export function LightsDots({ lights, size = "md" }: { lights: boolean[] | null; size?: "sm" | "md" }) {
  if (!lights || lights.length !== 3) return null;
  const dot = size === "sm" ? "size-2.5" : "size-4";
  const white = lights.filter(Boolean).length;
  return (
    <span className="flex gap-1.5" role="img" aria-label={`${white} white, ${3 - white} red`}>
      {lights.map((l, i) => (
        <span key={i} className={`${dot} rounded-full ${l ? "bg-chalk" : "bg-red"}`} />
      ))}
    </span>
  );
}

/**
 * Corner mark on a reviewed video tile: the lights as dots, or a small tick when the
 * coach reviewed it without judging lights. Nothing when there's no review.
 */
export function ReviewBadge({ reviewed, lights }: { reviewed: boolean; lights: boolean[] | null }) {
  if (!reviewed) return null;
  if (lights && lights.length === 3) return <LightsDots lights={lights} size="sm" />;
  return (
    <span className="bg-iron/70 flex size-6 items-center justify-center rounded-full" role="img" aria-label="Reviewed">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 12.5 4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

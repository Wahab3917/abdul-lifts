/** Loaded bar across the full width, from design/Sign in.png. Same parts as the lifter art. */
const CHALK = "#EDEAE3";
const MUTED = "#9C9A95";
const COLLAR = "#5A5A5A";

function Plates() {
  return (
    <>
      <rect x="22" y="0" width="22" height="120" rx="4" fill={CHALK} />
      <rect x="47" y="14" width="16" height="92" rx="3" fill={MUTED} />
      <rect x="66" y="48" width="9" height="24" rx="2" fill={COLLAR} />
    </>
  );
}

export function Barbell({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 390 120" aria-hidden="true" className={`block h-auto w-full ${className}`}>
      <rect x="0" y="57" width="390" height="6" fill={CHALK} />
      <Plates />
      <g transform="matrix(-1 0 0 1 390 0)">
        <Plates />
      </g>
    </svg>
  );
}

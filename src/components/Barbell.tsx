/**
 * The site's barbell (login page): same loading as the favicon and preloader,
 * a sleeve stop, a big chalk plate, then a smaller grey one, each side.
 * Fixed on purpose; only the home illustration shows a real weight.
 */
const CHALK = "#EDEAE3";
const PLATE = "#8E8B86";
const COLLAR = "#5A5A5A";

function Plates() {
  return (
    <>
      {/* Sleeve stop on the bar, just inside the plates, as in the home illustration. */}
      <rect x="65" y="48" width="8" height="24" rx="2" fill={COLLAR} />
      <rect x="40" y="0" width="22" height="120" rx="4" fill={CHALK} />
      <rect x="21" y="22" width="16" height="76" rx="3" fill={PLATE} />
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

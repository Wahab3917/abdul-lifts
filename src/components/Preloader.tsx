import { PreloaderDone } from "./PreloaderDone";

const KEY = "abdul-lifts-preloaded";

// Runs before the overlay is parsed: hide it if it already played this visit.
const script = `try{if(sessionStorage.getItem("${KEY}"))document.documentElement.classList.add("preloaded");else sessionStorage.setItem("${KEY}","1")}catch(e){document.documentElement.classList.add("preloaded")}`;

const CHALK = "var(--color-chalk)";
const PLATE = "#8E8B86";
const COLLAR = "#5A5A5A";
const LINE = "var(--color-line)";

// 240-unit drawing, centred on x = 120. Left-side shapes only; the right side is
// mirrored from these so the two sides always match.
const W = 240;
const BAR_Y = 78;
const plates = [
  // Same loading as the favicon and login barbell: big chalk inside, smaller grey outside.
  { x: 50, w: 14, h: 80, fill: CHALK, delay: 350 },
  { x: 37, w: 11, h: 60, fill: PLATE, delay: 750 },
];
const stop = { x: 66, w: 5, h: 18 }; // sleeve stop inside the plates, part of the bar
const collar = { x: 30, w: 5, h: 16 }; // clipped on outside the plates

const mirror = (x: number, w: number) => W - x - w;

function Rect({ x, w, h, fill, className, delay }: { x: number; w: number; h: number; fill: string; className?: string; delay?: number }) {
  return (
    <rect
      className={className}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
      x={x}
      y={BAR_Y - h / 2}
      width={w}
      height={h}
      rx="1.5"
      fill={fill}
    />
  );
}

/** The bar gets loaded: once per visit, public home page only. */
export function Preloader() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <div
        aria-hidden="true"
        className="preloader bg-iron pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
      >
        <svg width="240" height="96" viewBox="0 30 240 96">
          <g className="preloader-bar">
            <rect x="8" y="118" width="224" height="2" rx="1" fill={LINE} />
            <line x1="6" y1={BAR_Y} x2="234" y2={BAR_Y} stroke={CHALK} strokeWidth="5" strokeLinecap="round" />
            <Rect {...stop} fill={COLLAR} />
            <Rect {...stop} x={mirror(stop.x, stop.w)} fill={COLLAR} />
          </g>
          {plates.map((p) => (
            <g key={p.x}>
              <Rect {...p} className="preloader-plate-l" />
              <Rect {...p} x={mirror(p.x, p.w)} className="preloader-plate-r" />
            </g>
          ))}
          <Rect {...collar} fill={COLLAR} className="preloader-collar" />
          <Rect {...collar} x={mirror(collar.x, collar.w)} fill={COLLAR} className="preloader-collar" />
        </svg>
      </div>
      <PreloaderDone />
    </>
  );
}

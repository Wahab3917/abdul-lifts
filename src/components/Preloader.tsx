import { PreloaderDone } from "./PreloaderDone";

const KEY = "abdul-lifts-preloaded";

// Runs before the overlay is parsed: hide it if it already played this visit.
const script = `try{if(sessionStorage.getItem("${KEY}"))document.documentElement.classList.add("preloaded");else sessionStorage.setItem("${KEY}","1")}catch(e){document.documentElement.classList.add("preloaded")}`;

const plates = [
  // [x left, x right, y, width, height, colour, delay ms], biggest first.
  [36, 151, 10, 13, 70, "var(--color-chalk)", 350],
  [24, 166, 18, 10, 54, "#8E8B86", 500],
  [15, 178, 30, 7, 30, "#5A5A5A", 650],
] as const;

/** Bar loads, then the name: once per visit, public home page only. */
export function Preloader() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <div
        aria-hidden="true"
        className="preloader bg-iron pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center gap-5"
      >
        <svg width="200" height="90" viewBox="0 0 200 90">
          <line
            className="preloader-bar"
            x1="0"
            y1="45"
            x2="200"
            y2="45"
            stroke="var(--color-chalk)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {plates.flatMap(([xl, xr, y, w, h, fill, delay]) =>
            [xl, xr].map((x) => (
              <rect
                key={x}
                className="preloader-plate"
                style={{ animationDelay: `${delay}ms` }}
                x={x}
                y={y}
                width={w}
                height={h}
                rx="3"
                fill={fill}
              />
            )),
          )}
        </svg>
        <span className="preloader-name font-display text-[34px] leading-none font-extrabold tracking-wide uppercase">
          Abdul Lifts
        </span>
      </div>
      <PreloaderDone />
    </>
  );
}

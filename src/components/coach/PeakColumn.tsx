import Link from "next/link";
import { VideoMark } from "@/components/peaks/VideoMark";
import { kgText, LIFT_NAMES, LIFTS, ORDINALS, plannedText, type Peak } from "@/lib/peaks";

/** Desktop left column when reviewing a meet attempt: that peak's attempts, lift by lift. */
export function PeakColumn({ peak, currentVideoId }: { peak: Peak; currentVideoId: string }) {
  return (
    <nav aria-label={`${peak.name} attempts`}>
      <p className="text-muted text-[15px]">Meet</p>
      <h2 className="font-display text-[44px] leading-none font-extrabold uppercase">{peak.name}</h2>
      {LIFTS.map((lift) => (
        <section key={lift} className="border-line mt-5 border-t pt-4">
          <h3 className="text-[17px] font-semibold">{LIFT_NAMES[lift]}</h3>
          <ul className="mt-1">
            {[1, 2, 3].map((n) => {
              const a = peak.attempts.find((x) => x.lift === lift && x.attempt === n);
              const kg = a ? (a.kg !== null ? kgText(a.kg) : plannedText(a)) : null;
              const body = (
                <>
                  <span className="w-10">{ORDINALS[n - 1]}</span>
                  <span className="font-display flex-1 text-[17px] font-bold">{kg ? `${kg} kg` : "–"}</span>
                  {a?.video && <VideoMark />}
                  <span className="text-muted text-[14px]">
                    {a?.made === true ? "Made" : a?.made === false ? "Missed" : ""}
                  </span>
                </>
              );
              const current = a?.video?.id === currentVideoId;
              return (
                <li key={n}>
                  {a?.video ? (
                    <Link
                      href={`/coach/review/${a.video.id}`}
                      aria-current={current ? "page" : undefined}
                      className={`-mx-3 flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] ${
                        current ? "bg-surface text-chalk" : "text-soft hover:bg-surface"
                      }`}
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="text-muted flex min-h-11 items-center gap-3 text-[15px]">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

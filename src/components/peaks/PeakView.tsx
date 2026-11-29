import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { SheetWarning } from "@/components/SheetWarning";
import { getLifterHome } from "@/lib/home-data";
import {
  attemptKg,
  getMaxTotals,
  getPeaks,
  kgText,
  LIFT_NAMES,
  LIFTS,
  ORDINALS,
  peakCountdown,
  plannedText,
  type Attempt,
  type Peak,
} from "@/lib/peaks";
import { BodyweightForm } from "./BodyweightForm";
import { VideoMark } from "./VideoMark";
import { MaxChart } from "./MaxChart";

/** The peak to open on: the next one after the current week, else the latest. */
export async function defaultPeakNumber() {
  const [peaks, home] = await Promise.all([getPeaks(), getLifterHome()]);
  const upcoming = home.week?.upcoming.find((u) => u.kind === "peak");
  const next = upcoming ? peaks.find((p) => p.name === upcoming.name) : null;
  return (next ?? peaks[peaks.length - 1])?.number ?? null;
}

/**
 * Peaks: a tab per meet with its attempts (plan from the sheet, results from Abdul),
 * Wasiq's notes, and the training max total chart. `coach` makes it read-only and
 * opens attempts in the review screen.
 */
export async function PeakView({ number, base, coach = false }: { number: number; base: string; coach?: boolean }) {
  const [peaks, bars, home] = await Promise.all([getPeaks(), getMaxTotals(), getLifterHome()]);
  const peak = peaks.find((p) => p.number === number);
  if (!peak) notFound();

  const upcomingName = home.week?.upcoming.find((u) => u.kind === "peak")?.name ?? null;
  const isNext = peak.name === upcomingName;
  const hasBests = LIFTS.some((l) => peak.best[l] !== null);
  const flagged = peak.attempts.filter((a) => a.flagged);
  const hasPlan = peak.attempts.length > 0;

  return (
    <PageContainer>
      <h1 className="font-display mt-6 text-[64px] leading-[0.95] font-extrabold uppercase">Peaks</h1>

      <nav aria-label="Peaks" className="border-line mt-6 flex gap-8 border-b">
        {peaks.map((p) => {
          const on = p.number === peak.number;
          return (
            <Link
              key={p.number}
              href={`${base}/${p.number}`}
              aria-current={on ? "page" : undefined}
              className={`-mb-px flex min-h-11 items-center border-b-2 text-[19px] font-semibold ${
                on ? "border-chalk text-chalk" : "text-muted hover:text-soft border-transparent"
              }`}
            >
              {p.name}
            </Link>
          );
        })}
      </nav>

      {!hasPlan && (
        <p className="text-muted mt-6 text-[17px] leading-relaxed">
          {peak.name}’s attempts aren’t in the sheet yet.
          {coach ? " Add a P" + peak.number + " tab with the plan." : " Your coach adds them when it’s time; you can also add them here."}
        </p>
      )}

      {hasBests && (
        <p className="mt-6 text-[17px]">
          Bests{" "}
          <span className="font-display text-[22px] font-bold">
            {LIFTS.map((l) => (peak.best[l] === null ? "–" : kgText(peak.best[l]!))).join(" / ")}
          </span>
          {LIFTS.every((l) => peak.best[l] !== null) && (
            <span className="text-muted">, total {kgText(LIFTS.reduce((s, l) => s + peak.best[l]!, 0))}</span>
          )}
        </p>
      )}
      <div className="mt-1">
        {coach ? (
          <p className="text-muted text-[15px]">Bodyweight {peak.bodyweight === null ? "not set" : `${peak.bodyweight} kg`}</p>
        ) : (
          <BodyweightForm peakNumber={peak.number} kg={peak.bodyweight} />
        )}
      </div>

      {flagged.length > 0 && (
        <SheetWarning className="mt-6">
          The sheet has {flagged.map((a) => `${LIFT_NAMES[a.lift].toLowerCase()} ${a.attempt}`).join(", ")} at{" "}
          {flagged.map((a) => a.planned_raw).join(", ")}. Showing a tenth{coach ? "." : " until your coach fixes it."}
        </SheetWarning>
      )}

      <AttemptsTable peak={peak} base={base} coach={coach} />

      {peak.notes.length > 0 && (
        <section className="bg-surface mt-6 rounded-2xl p-4">
          <p className="text-muted text-[15px]">From the sheet</p>
          <ul className="mt-1 space-y-1">
            {peak.notes.map((n, i) => (
              <li key={i} className="text-[17px] leading-relaxed">
                {n}
              </li>
            ))}
          </ul>
        </section>
      )}

      <MaxChart bars={bars} />

      {isNext && (
        <section className="border-line mt-10 border-t pt-6">
          <h2 className="text-[19px] font-semibold">{peak.name}</h2>
          <p className="mt-1 text-[17px] leading-relaxed">
            {peakCountdown(home.week) ?? "Coming up."}
            {!hasPlan &&
              (coach
                ? ` Add a P${peak.number} tab to the sheet with the attempts when it’s time.`
                : " Your coach plans attempts here when it’s time.")}
          </p>
        </section>
      )}
    </PageContainer>
  );
}

function AttemptsTable({ peak, base, coach }: { peak: Peak; base: string; coach: boolean }) {
  return (
    <div className="mt-6">
      <div className="text-muted grid grid-cols-[5.5rem_repeat(3,minmax(0,1fr))] gap-2 pb-2 text-center text-[15px]">
        <span />
        {ORDINALS.map((o) => (
          <span key={o}>{o}</span>
        ))}
      </div>
      {LIFTS.map((lift) => (
        <div key={lift} className="border-line grid grid-cols-[5.5rem_repeat(3,minmax(0,1fr))] items-center gap-2 border-t py-3">
          <span className="text-[17px] font-semibold">{LIFT_NAMES[lift]}</span>
          {[1, 2, 3].map((n) => {
            const a = peak.attempts.find((x) => x.lift === lift && x.attempt === n) ?? null;
            return <Cell key={n} attempt={a} href={`${base}/${peak.number}/${lift}/${n}`} coach={coach} />;
          })}
        </div>
      ))}
    </div>
  );
}

/** One attempt: kg (taken, or the plan in grey), backup choice, made or missed once recorded. */
function Cell({ attempt, href, coach }: { attempt: Attempt | null; href: string; coach: boolean }) {
  const box = "relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center";
  if (!attempt || attemptKg(attempt) === null) {
    if (coach) return <div className={`${box} border-line text-muted border border-dashed text-[15px]`}>–</div>;
    return (
      <Link href={href} className={`${box} border-line text-soft hover:border-muted border border-dashed text-[15px] active:scale-[0.97]`}>
        Add
      </Link>
    );
  }
  const taken = attempt.kg !== null;
  const body = (
    <>
      <span className={`font-display text-[22px] leading-none font-bold ${taken ? "" : "text-muted"}`}>
        {taken ? kgText(attempt.kg!) : plannedText(attempt)}
      </span>
      {attempt.video && <VideoMark className="absolute top-1.5 right-1.5" />}
      <span className={`text-[12px] ${attempt.made === true ? "text-chalk" : "text-muted"}`}>
        {attempt.made === true ? "Made" : attempt.made === false ? "Missed" : taken ? "Taken" : "planned"}
      </span>
    </>
  );
  if (coach) {
    const v = attempt.video;
    return v ? (
      <Link href={`/coach/review/${v.id}`} className={`${box} bg-surface hover:bg-line active:scale-[0.97]`}>
        {body}
      </Link>
    ) : (
      <div className={`${box} bg-surface`}>{body}</div>
    );
  }
  return (
    <Link href={href} className={`${box} bg-surface hover:bg-line active:scale-[0.97]`}>
      {body}
    </Link>
  );
}

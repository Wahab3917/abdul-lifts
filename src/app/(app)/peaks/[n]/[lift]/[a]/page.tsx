import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  bestAttempt,
  getPeaks,
  goodLift,
  kgText,
  LIFT_NAMES,
  LIFTS,
  ORDINAL_WORDS,
  plannedText,
  type Lift,
} from "@/lib/peaks";
import { lightsLine } from "@/lib/reviews";
import { signedVideoUrl } from "@/lib/video-urls";
import { AttemptScreen } from "./AttemptScreen";

type Params = Promise<{ n: string; lift: string; a: string }>;

/** The training max for a lift in the last cycle before this peak, for "+10 kg on Cycle 2 max". */
async function cycleMaxBefore(sortOrder: number, lift: Lift) {
  const supabase = await createClient();
  const column = lift === "squat" ? "max_squat" : lift === "bench" ? "max_bench" : "max_deadlift";
  const { data } = await supabase
    .from("weeks")
    .select(`position, ${column}, blocks!inner(kind, name, sort_order)`)
    .eq("blocks.kind", "cycle")
    .lt("blocks.sort_order", sortOrder)
    .not(column, "is", null)
    .is("removed_at", null);
  type W = { position: number; blocks: { name: string; sort_order: number } } & Record<string, unknown>;
  const rows = ((data ?? []) as unknown as W[]).sort(
    (x, y) => y.blocks.sort_order - x.blocks.sort_order || y.position - x.position,
  );
  const w = rows[0];
  return w ? { name: w.blocks.name, kg: Number(w[column]) } : null;
}

/** One meet attempt: video, the kg, three lights with reasons, the lift's attempts, stats, notes. */
export default async function AttemptPage({ params }: { params: Params }) {
  // Signs video links (reads the clock), so it renders per request.
  await connection();
  const { n, lift: rawLift, a } = await params;
  const number = Number(n);
  const lift = rawLift as Lift;
  const attemptNo = Number(a);
  if (!LIFTS.includes(lift) || ![1, 2, 3].includes(attemptNo)) notFound();

  const peaks = await getPeaks();
  const peak = peaks.find((p) => p.number === number);
  if (!peak) notFound();

  const attempt = peak.attempts.find((x) => x.lift === lift && x.attempt === attemptNo) ?? null;
  const liftAttempts = [1, 2, 3].map((i) => peak.attempts.find((x) => x.lift === lift && x.attempt === i) ?? null);
  const best = bestAttempt(peak.attempts, lift);
  const kg = attempt?.kg ?? attempt?.planned_kg ?? null;
  const before = await cycleMaxBefore(peak.sortOrder, lift);
  const video = attempt?.video ?? null;
  const review = video?.reviews?.[0] ?? null;

  const stats = [
    peak.bodyweight !== null ? { value: kgText(peak.bodyweight), label: "kg bodyweight" } : null,
    peak.bodyweight && kg ? { value: `${(kg / peak.bodyweight).toFixed(2)}×`, label: "bodyweight" } : null,
    before && kg ? { value: `${kg - before.kg >= 0 ? "+" : "−"}${kgText(Math.abs(kg - before.kg))}`, label: `kg on ${before.name} max` } : null,
  ].filter((s): s is { value: string; label: string } => s !== null);

  return (
    <AttemptScreen
      key={`${number}-${lift}-${attemptNo}`}
      peakNumber={number}
      lift={lift}
      attemptNo={attemptNo}
      attemptId={attempt?.id ?? null}
      title={`${peak.name}, ${LIFT_NAMES[lift].toLowerCase()}, ${ORDINAL_WORDS[attemptNo - 1]} attempt`}
      backHref={`/peaks/${number}`}
      planned={attempt ? plannedText(attempt) : null}
      initial={{
        kg: attempt?.kg !== null && attempt?.kg !== undefined ? String(attempt.kg) : attempt?.planned_kg ? String(attempt.planned_kg) : "",
        lights: attempt?.lights ?? [null, null, null],
        reasons: attempt?.red_reasons ?? [null, null, null],
        note: video?.lifter_note ?? "",
      }}
      isBest={!!best && best.id === attempt?.id}
      bestLabel={`Best ${LIFT_NAMES[lift].toLowerCase()}`}
      video={
        video
          ? {
              id: video.id,
              src: signedVideoUrl(video.r2_key),
              poster: video.poster_key ? signedVideoUrl(video.poster_key) : null,
              durationS: video.duration_s === null ? null : Number(video.duration_s),
              sent: !!video.sent_at,
            }
          : null
      }
      rows={liftAttempts.map((x, i) => ({
        n: i + 1,
        href: `/peaks/${number}/${lift}/${i + 1}`,
        kg: x ? (x.kg !== null ? kgText(x.kg) : plannedText(x)) : null,
        planned: !!x && x.kg === null,
        lights: x?.lights ?? null,
        current: i + 1 === attemptNo,
      }))}
      stats={stats}
      coach={
        review
          ? {
              id: review.id,
              unseen: !review.seen_at,
              remark: review.remark,
              nextIdea: review.next_idea,
              lightsText: lightsLine(review.lights),
              lights: review.lights,
              technique: review.technique,
            }
          : null
      }
      goodNow={goodLift(attempt?.lights ?? null)}
    />
  );
}

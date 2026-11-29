import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PeakColumn } from "@/components/coach/PeakColumn";
import { WeekColumn } from "@/components/coach/WeekColumn";
import { getPeaks, kgText, LIFT_NAMES, plannedText } from "@/lib/peaks";
import { requireCoach } from "@/lib/auth";
import { getMyReview, getQueue, knownTags, type Marker } from "@/lib/reviews";
import { actualLine, kg, setLine, sheetText } from "@/lib/sets";
import { createClient } from "@/lib/supabase/server";
import { getWeek } from "@/lib/training";
import { signedVideoUrl } from "@/lib/video-urls";
import { ReviewScreen } from "./ReviewScreen";

type Params = Promise<{ id: string }>;

/** Which training max a lift's percentage is of, by name. */
function maxFor(name: string, w: { max_squat: number | null; max_bench: number | null; max_deadlift: number | null }) {
  const n = name.toLowerCase();
  const v = n.includes("squat") ? w.max_squat : n.includes("bench") ? w.max_bench : n.includes("deadlift") ? w.max_deadlift : null;
  return v === null ? null : Number(v);
}

/** Review a lift (coach). Phone: one column. Desktop: week, video, review form. */
export default async function ReviewPage({ params }: { params: Params }) {
  // Signs video links (reads the clock), so it renders per request.
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const coach = await requireCoach();

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("videos")
    .select(
      `id, r2_key, poster_key, duration_s, actual_kg, actual_reps, actual_rpe, lifter_note,
       exercises(id, days(number, weeks(sheet_name, max_squat, max_bench, max_deadlift))),
       peak_attempts!videos_peak_attempt_id_fkey(lift, attempt, kg, planned_kg, planned_alt_kg, peaks(name, blocks(number)))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!video) notFound();

  const link = video.exercises as unknown as {
    id: number;
    days: {
      number: number;
      weeks: { sheet_name: string; max_squat: number | null; max_bench: number | null; max_deadlift: number | null };
    };
  } | null;

  // A meet attempt instead of a training set.
  const pa = video.peak_attempts as unknown as {
    lift: "squat" | "bench" | "deadlift";
    attempt: number;
    kg: number | null;
    planned_kg: number | null;
    planned_alt_kg: number[] | null;
    peaks: { name: string; blocks: { number: number } | null } | null;
  } | null;

  const [week, review, tags, queue, peaks] = await Promise.all([
    link ? getWeek(link.days.weeks.sheet_name) : null,
    getMyReview(id, coach.id),
    knownTags(coach.id),
    getQueue(coach.id),
    pa ? getPeaks() : Promise.resolve([]),
  ]);
  const peak = pa?.peaks?.blocks ? (peaks.find((p) => p.number === pa.peaks!.blocks!.number) ?? null) : null;
  const day = week?.days.find((d) => d.number === link?.days.number) ?? null;
  const exercise = day?.exercises.find((e) => e.id === link?.id) ?? null;

  // Next: the first set waiting after this one in programme order, else the first waiting.
  const waiting = queue.toReview.map((q) => q.videoId);
  const at = waiting.indexOf(id);
  const after = at >= 0 ? [...waiting.slice(at + 1), ...waiting.slice(0, at)] : waiting;
  const nextId = after.find((v) => v !== id) ?? null;

  const lifted = actualLine(
    {
      actual_kg: video.actual_kg === null ? null : Number(video.actual_kg),
      actual_reps: video.actual_reps,
      actual_rpe: video.actual_rpe === null ? null : Number(video.actual_rpe),
    },
    exercise?.sets ?? null,
  );
  const planned = exercise ? setLine(exercise) : null;
  const max = exercise && link ? maxFor(exercise.name, link.days.weeks) : null;
  const percent = exercise?.weight_kg && max ? Math.round((Number(exercise.weight_kg) / max) * 100) : null;
  const where = exercise && day ? `Day ${day.number}, ${exercise.role === "top" ? "top set" : "follow-up"}` : null;

  const ord = ["1st", "2nd", "3rd"];
  const attemptKg = pa ? (pa.kg ?? pa.planned_kg) : null;
  const attemptPlan = pa
    ? plannedText({ planned_kg: pa.planned_kg === null ? null : Number(pa.planned_kg), planned_alt_kg: (pa.planned_alt_kg ?? []).map(Number) })
    : null;
  const header = pa ? (
    <div className="mt-6">
      <h1 className="font-display text-[44px] leading-[0.95] font-extrabold uppercase lg:text-[52px]">
        {LIFT_NAMES[pa.lift]}
        {attemptKg !== null && ` ${kgText(Number(attemptKg))} kg`}
      </h1>
      <p className="text-muted mt-2 text-[17px]">
        {pa.peaks?.name}, {ord[pa.attempt - 1]} attempt.
        {attemptPlan && attemptPlan !== kgText(Number(attemptKg)) ? ` Planned ${attemptPlan}.` : ""}
      </p>
      {video.lifter_note && <p className="mt-4 text-[17px] leading-relaxed whitespace-pre-line">“{video.lifter_note}”</p>}
    </div>
  ) : (
    <div className="mt-6">
      <h1 className="font-display text-[44px] leading-[0.95] font-extrabold uppercase lg:text-[52px]">
        {exercise?.name ?? "Lift"}
        {lifted && <span className="hidden lg:inline"> {lifted}</span>}
      </h1>
      <p className="text-muted mt-2 text-[17px]">
        {[
          where,
          lifted ? `Lifted ${lifted}` : null,
          planned ? `Planned ${planned}${percent && max ? `, about ${percent}% of the ${kg(max)} max` : ""}` : null,
        ]
          .filter(Boolean)
          .join(". ")}
        .
      </p>
      {video.lifter_note && (
        <p className="mt-4 text-[17px] leading-relaxed whitespace-pre-line">“{video.lifter_note}”</p>
      )}
      {exercise?.notes && <p className="text-muted mt-3 text-[15px]">From the sheet: {sheetText(exercise.notes)}</p>}
    </div>
  );

  return (
    <ReviewScreen
      key={id}
      videoId={id}
      src={signedVideoUrl(video.r2_key)}
      poster={video.poster_key ? signedVideoUrl(video.poster_key) : null}
      durationS={video.duration_s === null ? null : Number(video.duration_s)}
      initial={
        review
          ? {
              lights: review.lights,
              technique: review.technique,
              tags: review.tags ?? [],
              remark: review.remark ?? "",
              nextIdea: review.next_idea ?? "",
              markers: (review.markers ?? []) as Marker[],
            }
          : null
      }
      knownTags={tags}
      nextHref={nextId ? `/coach/review/${nextId}` : "/coach"}
      skipHref={nextId ? `/coach/review/${nextId}` : null}
      header={header}
      weekColumn={
        peak ? <PeakColumn peak={peak} currentVideoId={id} /> : week ? <WeekColumn week={week} currentVideoId={id} /> : null
      }
    />
  );
}

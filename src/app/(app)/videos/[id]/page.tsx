import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { SheetWarning } from "@/components/SheetWarning";
import { actualLine, kg, mainLifts, setLabel, setLine, sheetRow, sheetText } from "@/lib/sets";
import { createClient } from "@/lib/supabase/server";
import { getWeek, type SetExercise } from "@/lib/training";
import { signedVideoUrl } from "@/lib/video-urls";
import { DaySheet } from "./DaySheet";
import { sharedRpe } from "@/components/SheetTable";
import { DeleteVideo } from "./DeleteVideo";
import { ReviewPanel, type LiftReview } from "./ReviewPanel";
import { lightsLine } from "@/lib/reviews";
import { timeAgo } from "@/lib/time";
import { Player, type Marker } from "@/components/player/Player";

type Params = Promise<{ id: string }>;

/** Lift: play a set back slowly, frame by frame, with the day's sheet a tap away. */
export default async function LiftPage({ params }: { params: Params }) {
  // Reads the clock (sync times, signed video links), so it renders per request.
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("videos")
    .select(
      `id, r2_key, poster_key, duration_s, uploaded_at, sent_at, actual_kg, actual_reps, actual_rpe, lifter_note,
       exercises(id, days(number, weeks(sheet_name))),
       reviews(id, lights, technique, tags, remark, next_idea, markers, seen_at, updated_at, profiles(name))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!video) notFound();

  const link = video.exercises as unknown as {
    id: number;
    days: { number: number; weeks: { sheet_name: string } };
  } | null;
  const week = link ? await getWeek(link.days.weeks.sheet_name) : null;
  const day = week?.days.find((d) => d.number === link?.days.number) ?? null;
  const exercise = day?.exercises.find((e) => e.id === link?.id) ?? null;
  // The other set of the same lift (top set <-> follow-up), to jump between them.
  const pair = day ? mainLifts(day.exercises).find((l) => l.top?.id === exercise?.id || l.followup?.id === exercise?.id) : null;
  const other = (pair ? (pair.top?.id === exercise?.id ? pair.followup : pair.top) : null) as SetExercise | null;
  const plannedRpe = exercise ? (exercise.rpe !== null ? kg(Number(exercise.rpe)) : exercise.rpe_text) : null;
  const dayHref = week && day ? `/training/${encodeURIComponent(week.sheet_name)}/day/${day.number}` : "/training";

  type RawReview = {
    id: string;
    lights: boolean[] | null;
    technique: number | null;
    tags: string[] | null;
    remark: string | null;
    next_idea: string | null;
    markers: Marker[] | null;
    seen_at: string | null;
    updated_at: string;
    profiles: { name: string | null } | null;
  };
  const rawReview = ((video.reviews ?? []) as unknown as RawReview[])[0] ?? null;
  const markers: Marker[] = (rawReview?.markers ?? [])
    .filter((m) => typeof m?.t === "number")
    .sort((a, b) => a.t - b.t);
  const review: LiftReview | null = rawReview
    ? {
        id: rawReview.id,
        coachName: rawReview.profiles?.name?.split(" ")[0] ?? "your coach",
        when: timeAgo(rawReview.updated_at),
        lights: rawReview.lights,
        lightsText: lightsLine(rawReview.lights),
        technique: rawReview.technique,
        tags: rawReview.tags ?? [],
        remark: rawReview.remark,
        nextIdea: rawReview.next_idea,
        markers,
        unseen: !rawReview.seen_at,
      }
    : null;

  const src = video.uploaded_at ? signedVideoUrl(video.r2_key) : null;
  const poster = video.poster_key ? signedVideoUrl(video.poster_key) : null;
  const actual = actualLine(
    {
      actual_kg: video.actual_kg === null ? null : Number(video.actual_kg),
      actual_reps: video.actual_reps,
      actual_rpe: video.actual_rpe === null ? null : Number(video.actual_rpe),
    },
    exercise?.sets ?? null,
  );

  const rows = (day?.exercises ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((e) => ({ ...sheetRow(e), current: e.id === exercise?.id }));
  const rpeForAll = sharedRpe(rows);
  // Said once above the table instead of on every row.
  const rpeNote = rpeForAll
    ? rows.every((r) => r.rpe !== null)
      ? `All at RPE ${rpeForAll}`
      : `Accessories at RPE ${rpeForAll}`
    : null;
  const block = week
    ? week.block.kind === "deload"
      ? `Deload ${week.block.number}`
      : `${week.block.name}, Week ${week.number}`
    : null;

  return (
    <>
      <Player videoId={video.id} repairPoster src={src} poster={poster} durationS={video.duration_s === null ? null : Number(video.duration_s)} markers={markers} backHref={dayHref} />

      <PageContainer>
        <h1 className="mt-6 text-[22px] font-semibold">{exercise ? setLabel(exercise) : "Video"}</h1>
        <p className="text-muted mt-0.5 text-[15px]">
          {!video.uploaded_at
            ? "Still uploading"
            : review
              ? "Reviewed"
              : video.sent_at
                ? "Sent to coach"
                : "Not sent to coach yet"}
        </p>

        <dl className="mt-5 flex gap-10">
          <div>
            <dd className="font-display text-[30px] leading-none font-bold">{actual ?? "–"}</dd>
            <dt className="text-muted mt-1 text-[15px]">lifted</dt>
          </div>
          {exercise && (
            <div>
              <dd className="font-display text-[30px] leading-none font-bold">{setLine(exercise)}</dd>
              <dt className="text-muted mt-1 text-[15px]">sheet</dt>
            </div>
          )}
          {plannedRpe && (
            <div>
              <dd className="font-display text-[30px] leading-none font-bold">{plannedRpe}</dd>
              <dt className="text-muted mt-1 text-[15px]">RPE</dt>
            </div>
          )}
        </dl>

        {exercise?.flagged && exercise.weight_raw !== null && (
          <SheetWarning className="mt-6">
            The sheet says {kg(Number(exercise.weight_raw))} kg here. Showing {kg(Number(exercise.weight_kg))} until your coach fixes it.
          </SheetWarning>
        )}

        {review && <ReviewPanel review={review} />}

        {/* Notes sit together in one panel, split by space rather than lines. */}
        {(exercise?.notes || video.lifter_note) && (
          <div className="bg-surface mt-6 space-y-4 rounded-2xl p-4">
            {exercise?.notes && (
              <div>
                <p className="text-muted text-[15px]">From the sheet</p>
                <p className="mt-1 text-[17px] leading-relaxed whitespace-pre-line">{sheetText(exercise.notes)}</p>
              </div>
            )}
            {video.lifter_note && (
              <div>
                <p className="text-muted text-[15px]">Your note</p>
                <p className="mt-1 text-[17px] leading-relaxed whitespace-pre-line">{video.lifter_note}</p>
              </div>
            )}
          </div>
        )}

        {other && (
          <Link
            href={other.video ? `/videos/${other.video.id}` : `/upload?set=${other.id}`}
            className="bg-surface hover:bg-line mt-3 flex min-h-16 items-center justify-between gap-4 rounded-2xl px-4 py-3 transition-colors active:scale-[0.99]"
          >
            <span>
              <span className="text-muted block text-[15px]">{other.role === "top" ? "Top set" : "Follow-up"}</span>
              <span className="font-display block text-[24px] leading-tight font-bold">
                {/* What was lifted, as on the Day screen; the plan until it's filled in. */}
                {(other.video &&
                  actualLine(
                    {
                      actual_kg: other.video.actual_kg === null ? null : Number(other.video.actual_kg),
                      actual_reps: other.video.actual_reps,
                      actual_rpe: other.video.actual_rpe === null ? null : Number(other.video.actual_rpe),
                    },
                    other.sets,
                  )) ||
                  setLine(other)}
              </span>
            </span>
            <span className="text-soft flex items-center gap-1 text-[15px]">
              {other.video ? "Watch" : "Add video"}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </span>
          </Link>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-x-8">
          {exercise && (
            <Link
              href={`/upload?set=${exercise.id}`}
              className="text-soft hover:text-chalk flex min-h-11 w-fit items-center text-[17px] underline underline-offset-4 active:opacity-70"
            >
              {video.sent_at ? "Edit details" : "Edit and send to coach"}
            </Link>
          )}
          <DeleteVideo videoId={video.id} done={dayHref} />
        </div>

        {day && block && <DaySheet title={`Day ${day.number} sheet`} subtitle={`${block}.${rpeNote ? ` ${rpeNote}.` : ""}`} rows={rows} hideRpe={!!rpeForAll} />}
      </PageContainer>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { actualLine, setLabel, setLine } from "@/lib/sets";
import { createClient } from "@/lib/supabase/server";
import { getWeek } from "@/lib/training";
import { signedVideoUrl } from "@/lib/video-urls";
import { DaySheet, type SheetRow } from "./DaySheet";
import { DeleteVideo } from "./DeleteVideo";
import { Player, type Marker } from "./Player";

type Params = Promise<{ id: string }>;

/** Lift: play a set back slowly, frame by frame, with the day's sheet a tap away. */
export default async function LiftPage({ params }: { params: Params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: video } = await supabase
    .from("videos")
    .select(
      `id, r2_key, poster_key, duration_s, uploaded_at, sent_at, actual_kg, actual_reps, actual_rpe, lifter_note,
       exercises(id, days(number, weeks(sheet_name))),
       reviews(markers)`,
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
  const dayHref = week && day ? `/training/${encodeURIComponent(week.sheet_name)}/day/${day.number}` : "/training";

  const markers: Marker[] = ((video.reviews ?? []) as { markers: Marker[] | null }[])
    .flatMap((r) => r.markers ?? [])
    .filter((m) => typeof m?.t === "number")
    .sort((a, b) => a.t - b.t);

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

  const rows: SheetRow[] = (day?.exercises ?? [])
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((e) => ({
      id: e.id,
      name: e.name,
      kg: e.weight_kg === null ? null : Number(e.weight_kg),
      sheetKg: e.flagged && e.weight_raw !== null ? Number(e.weight_raw) : null,
      setsReps: `${e.sets ?? "?"}×${e.reps ?? "?"}`,
      rpe: e.rpe !== null ? String(Number(e.rpe)) : e.rpe_text,
      notes: e.notes,
      current: e.id === exercise?.id,
    }));
  const block = week
    ? week.block.kind === "deload"
      ? `Deload ${week.block.number}`
      : `${week.block.name}, Week ${week.number}`
    : null;

  return (
    <>
      <Player src={src} poster={poster} durationS={video.duration_s === null ? null : Number(video.duration_s)} markers={markers} backHref={dayHref} />

      <PageContainer>
        <h1 className="mt-6 text-[22px] font-semibold">{exercise ? setLabel(exercise) : "Video"}</h1>
        <dl className="mt-3 flex gap-10">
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
        </dl>

        {video.lifter_note && <p className="mt-5 text-[17px] leading-relaxed whitespace-pre-line">{video.lifter_note}</p>}
        <p className="text-muted mt-4 text-[15px]">
          {!video.uploaded_at ? "Still uploading." : video.sent_at ? "Sent to coach." : "Not sent to coach yet."}
        </p>

        <div className="border-line mt-6 flex flex-col gap-1 border-t pt-4">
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

        {day && block && <DaySheet title={`Day ${day.number} sheet`} subtitle={`${block}. Video keeps playing above.`} rows={rows} />}
      </PageContainer>
    </>
  );
}

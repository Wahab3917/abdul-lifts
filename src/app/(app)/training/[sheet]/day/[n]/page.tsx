import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClampedNote } from "@/components/ClampedNote";
import { PageContainer } from "@/components/PageContainer";
import { accessories, accessoryLine, actualLine, liftsTitle, mainLifts, plannedKg, setLine, sheetText } from "@/lib/sets";
import { getWeek, type SetExercise } from "@/lib/training";
import { signedVideoUrl } from "@/lib/video-urls";
import { NoteForm } from "./NoteForm";
import { VideoSlot } from "./VideoSlot";

type Params = Promise<{ sheet: string; n: string }>;

export default async function DayPage({ params }: { params: Params }) {
  // Reads the clock (sync times, signed video links), so it renders per request.
  await connection();
  const { sheet: rawSheet, n } = await params;
  const sheet = decodeURIComponent(rawSheet);
  const week = await getWeek(sheet);
  const day = week?.days.find((d) => d.number === Number(n));
  if (!week || !day) notFound();

  const lifts = mainLifts(day.exercises);
  const extras = accessories(day.exercises);
  // When every accessory has the same RPE (usually 9), say it once instead of on each row.
  const rpes = new Set(extras.map((e) => (e.rpe !== null ? String(Number(e.rpe)) : null)));
  const sharedRpe = extras.length > 1 && rpes.size === 1 ? [...rpes][0] : null;
  const videos = day.exercises.reduce((sum, e) => sum + e.videoCount, 0);
  const moved = Math.round(plannedKg(day.exercises));
  const weekLabel = week.block.kind === "deload" ? "Deload" : `Week ${week.number}`;

  return (
    <PageContainer>
      <Link
        href={`/training/${encodeURIComponent(week.sheet_name)}`}
        className="text-soft hover:text-chalk active:opacity-70 -ml-1 flex min-h-11 w-fit items-center gap-2 text-[17px]"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {weekLabel}
      </Link>

      <h1 className="font-display mt-3 text-[72px] leading-[0.9] font-extrabold uppercase">
        Day {day.number}
      </h1>
      <p className="text-muted mt-2 text-[17px]">
        {liftsTitle(lifts)}
        {day.label && ` (${day.label})`}
      </p>

      <dl className="border-line mt-6 flex gap-10 border-b pb-6">
        <Stat value={moved > 0 ? moved.toLocaleString("en") : "–"} label="kg planned" />
        <Stat value={String(videos)} label={videos === 1 ? "video" : "videos"} />
        <Stat value={day.session_rpe !== null ? String(Number(day.session_rpe)) : "–"} label="session RPE" />
      </dl>

      <NoteForm
        dayId={day.id}
        note={day.lifter_note}
        sessionRpe={day.session_rpe !== null ? Number(day.session_rpe) : null}
      />

      {lifts.map((l, i) => {
        const top = l.top as SetExercise | null;
        const followup = l.followup as SetExercise | null;
        const name = (top ?? followup)!.name;
        return (
          <section key={i} className="pt-8">
            <h2 className="text-[22px] font-semibold">{name}</h2>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <Slot label="Top set" exercise={top} />
              <Slot label="Follow-up" exercise={followup} />
            </div>
          </section>
        );
      })}

      {extras.length > 0 && (
        <details className="border-line group mt-8 border-t">
          <summary className="hover:text-soft flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-2">
            <span>
              <span className="block text-[19px] font-semibold">
                {extras.length} {extras.length === 1 ? "accessory" : "accessories"}
              </span>
              {sharedRpe && <span className="text-muted block text-[15px]">All at RPE {sharedRpe}</span>}
            </span>
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          {/* One table: a surface panel with two alternating tones, so every row stands off the page. */}
          <ol className="bg-surface border-line mt-2 mb-4 overflow-hidden rounded-2xl border">
            {extras.map((e, i) => (
              <li key={e.id} className="even:bg-line/45 grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-x-3 px-4 py-3.5">
                <span className="font-display text-muted text-[18px] font-bold tabular-nums">{i + 1}</span>
                <span className="text-[17px]">{e.name}</span>
                <span className="font-display text-[20px] font-bold whitespace-nowrap">
                  {accessoryLine(e, { rpe: !sharedRpe })}
                </span>
                {e.notes && <ClampedNote text={sheetText(e.notes)} className="col-start-2 col-end-4 mt-1" />}
              </li>
            ))}
          </ol>
        </details>
      )}
    </PageContainer>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dd className="font-display text-[30px] leading-none font-bold">{value}</dd>
      <dt className="text-muted mt-1 text-[15px]">{label}</dt>
    </div>
  );
}

/** A set's video slot, with what was lifted (or the sheet's plan until then). */
function Slot({ label, exercise }: { label: string; exercise: SetExercise | null }) {
  if (!exercise) return <div />;
  const v = exercise.video;
  return (
    <VideoSlot
      exerciseId={exercise.id}
      label={label}
      line={(v && actualLine(v, exercise.sets)) ?? setLine(exercise)}
      video={
        v
          ? {
              id: v.id,
              posterUrl: v.poster_key ? signedVideoUrl(v.poster_key) : null,
              // No poster (it failed to save): the tile shows a frame from the video itself.
              videoUrl: v.poster_key ? null : signedVideoUrl(v.r2_key),
              durationS: v.duration_s === null ? null : Number(v.duration_s),
            }
          : null
      }
      unfinishedUpload={exercise.unfinishedUpload}
    />
  );
}

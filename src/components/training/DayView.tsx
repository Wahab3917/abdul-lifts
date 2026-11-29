import Link from "next/link";
import { notFound } from "next/navigation";
import { ReviewBadge } from "@/components/LightsDots";
import { PageContainer } from "@/components/PageContainer";
import { SheetTable, sharedRpe as sharedRpeOf } from "@/components/SheetTable";
import { VideoThumb } from "@/components/VideoThumb";
import { NoteForm } from "@/app/(app)/training/[sheet]/day/[n]/NoteForm";
import { VideoSlot } from "@/app/(app)/training/[sheet]/day/[n]/VideoSlot";
import { accessories, actualLine, liftsTitle, mainLifts, plannedKg, setLine, sheetRow } from "@/lib/sets";
import { clock } from "@/lib/time";
import { getWeek, type SetExercise } from "@/lib/training";
import { signedVideoUrl } from "@/lib/video-urls";

/**
 * A training day: stats, Abdul's note, the main lifts as video tiles and the accessories.
 * Abdul's Day screen and the coach's read-only Program both use it; for the coach,
 * tiles open the review screen and nothing can be edited.
 */
export async function DayView({ sheet, n, base, coach = false }: { sheet: string; n: number; base: string; coach?: boolean }) {
  const week = await getWeek(sheet);
  const day = week?.days.find((d) => d.number === n);
  if (!week || !day) notFound();

  const lifts = mainLifts(day.exercises);
  const extras = accessories(day.exercises);
  // When every accessory has the same RPE (usually 9), say it once instead of on each row.
  const sharedRpe = sharedRpeOf(extras.map(sheetRow));
  const videos = day.exercises.reduce((sum, e) => sum + e.videoCount, 0);
  const moved = Math.round(plannedKg(day.exercises));
  const weekLabel = week.block.kind === "deload" ? "Deload" : `Week ${week.number}`;

  return (
    <PageContainer>
      <Link
        href={`${base}/${encodeURIComponent(week.sheet_name)}`}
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

      {coach ? (
        <section className="border-line border-b py-6">
          <h2 className="text-[19px] font-semibold">Abdul’s note</h2>
          <p className={`mt-3 text-[17px] leading-relaxed whitespace-pre-line ${day.lifter_note ? "" : "text-muted"}`}>
            {day.lifter_note ?? "No note."}
          </p>
        </section>
      ) : (
        <NoteForm
          dayId={day.id}
          note={day.lifter_note}
          sessionRpe={day.session_rpe !== null ? Number(day.session_rpe) : null}
        />
      )}

      {lifts.map((l, i) => {
        const top = l.top as SetExercise | null;
        const followup = l.followup as SetExercise | null;
        const name = (top ?? followup)!.name;
        return (
          <section key={i} className="pt-8">
            <h2 className="text-[22px] font-semibold">{name}</h2>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <Slot label="Top set" exercise={top} coach={coach} />
              <Slot label="Follow-up" exercise={followup} coach={coach} />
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
          <div className="mt-2 mb-4">
            <SheetTable rows={extras.map(sheetRow)} hideRpe={!!sharedRpe} />
          </div>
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
function Slot({ label, exercise, coach }: { label: string; exercise: SetExercise | null; coach: boolean }) {
  if (!exercise) return <div />;
  const v = exercise.video;
  const line = (v && actualLine(v, exercise.sets)) ?? setLine(exercise);
  if (coach) return <CoachSlot label={label} line={line} exercise={exercise} />;
  return (
    <VideoSlot
      exerciseId={exercise.id}
      label={label}
      line={line}
      video={
        v
          ? {
              id: v.id,
              posterUrl: v.poster_key ? signedVideoUrl(v.poster_key) : null,
              // Shown as a frame when there's no poster, and used to repair a bad one.
              videoUrl: signedVideoUrl(v.r2_key),
              durationS: v.duration_s === null ? null : Number(v.duration_s),
              reviewed: (v.reviews ?? []).length > 0,
              lights: v.reviews?.[0]?.lights ?? null,
            }
          : null
      }
      unfinishedUpload={exercise.unfinishedUpload}
    />
  );
}

/** The coach's tile: opens the review, shows the lights once reviewed. Unsent sets are hidden by access rules. */
function CoachSlot({ label, line, exercise }: { label: string; line: string; exercise: SetExercise }) {
  const v = exercise.video;
  const tile = "bg-surface relative flex aspect-[9/8] items-center justify-center overflow-hidden rounded-2xl";
  const caption = (
    <>
      <p className="text-muted mt-2.5 text-[15px] leading-tight">{label}</p>
      <p className="font-display mt-0.5 text-[24px] leading-none font-bold">{line}</p>
    </>
  );
  if (!v) {
    return (
      <div>
        <div className={tile}>
          <span className="text-muted text-[14px]">Not filmed</span>
        </div>
        {caption}
      </div>
    );
  }
  return (
    <Link href={`/coach/review/${v.id}`} className="group block rounded-2xl active:scale-[0.98]" aria-label={`Review ${label.toLowerCase()}, ${line}`}>
      <div className={tile}>
        <VideoThumb
          posterUrl={v.poster_key ? signedVideoUrl(v.poster_key) : null}
          videoUrl={v.poster_key ? null : signedVideoUrl(v.r2_key)}
          className="transition-opacity group-hover:opacity-85"
        />
        {v.duration_s !== null && (
          <span className="bg-iron/70 absolute bottom-2 left-2 rounded-md px-1.5 py-0.5 text-[14px] font-semibold">
            {clock(Number(v.duration_s))}
          </span>
        )}
        <span className="absolute top-2 right-2">
          <ReviewBadge reviewed={(v.reviews ?? []).length > 0} lights={v.reviews?.[0]?.lights ?? null} />
        </span>
      </div>
      {caption}
    </Link>
  );
}


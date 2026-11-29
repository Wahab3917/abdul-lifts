import { connection } from "next/server";
import Link from "next/link";
import { PageContainer } from "@/components/PageContainer";
import { loadableKg, mainLifts, setLabel, setLine, sheetWeight } from "@/lib/sets";
import { getCurrentSheet, getWeek, type SetExercise } from "@/lib/training";
import { signedVideoUrl } from "@/lib/video-urls";
import { UploadForm, type UploadDay } from "./UploadForm";

type SearchParams = Promise<{ set?: string }>;

/** Upload: pick a set from this week, choose a video, add what was lifted, send to coach. */
export default async function UploadPage({ searchParams }: { searchParams: SearchParams }) {
  // Reads the clock (sync times, signed video links), so it renders per request.
  await connection();
  const { set } = await searchParams;
  const sheet = await getCurrentSheet();
  const week = sheet ? await getWeek(sheet) : null;

  const days: UploadDay[] = (week?.days ?? []).map((day) => {
    const ordered = mainLifts(day.exercises).flatMap((l) => [l.top, l.followup]);
    const sets = ordered.filter((e): e is SetExercise => e !== null) as SetExercise[];
    return {
      number: day.number,
      href: `/training/${encodeURIComponent(week!.sheet_name)}/day/${day.number}`,
      slots: sets.map((e) => ({
        exerciseId: e.id,
        label: setLabel(e),
        name: e.name,
        line: setLine(e),
        sets: e.sets,
        startKg: loadableKg(e),
        sheetKg: sheetWeight(e),
        startReps: e.reps !== null && /^\d+$/.test(e.reps) ? Number(e.reps) : null,
        video: e.video
          ? {
              id: e.video.id,
              sent: !!e.video.sent_at,
              durationS: e.video.duration_s === null ? null : Number(e.video.duration_s),
              posterUrl: e.video.poster_key ? signedVideoUrl(e.video.poster_key) : null,
              videoUrl: e.video.poster_key ? null : signedVideoUrl(e.video.r2_key),
              playUrl: signedVideoUrl(e.video.r2_key),
              actualKg: e.video.actual_kg === null ? null : Number(e.video.actual_kg),
              actualReps: e.video.actual_reps,
              actualRpe: e.video.actual_rpe === null ? null : Number(e.video.actual_rpe),
              note: e.video.lifter_note,
            }
          : null,
      })),
    };
  });

  const requested = Number(set);
  const hasSlots = days.some((d) => d.slots.length > 0);

  return (
    <PageContainer>
      <header className="mt-2 flex items-center justify-between">
        <h1 className="font-display text-[64px] leading-none font-extrabold uppercase">Upload</h1>
        <Link
          href={sheet ? `/training/${encodeURIComponent(sheet)}` : "/home"}
          aria-label="Close"
          className="text-soft hover:text-chalk -mr-2 flex size-11 items-center justify-center active:opacity-70"
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </Link>
      </header>

      {hasSlots ? (
        <UploadForm days={days} initialSet={Number.isInteger(requested) ? requested : null} />
      ) : (
        <p className="text-muted mt-8 text-[17px]">
          No sets to film this week. Pick the current week on Training, or sync the sheet.
        </p>
      )}
    </PageContainer>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
import { accessories, accessoryLine, liftsTitle, mainLifts, plannedKg, setLine, type Exercise } from "@/lib/sets";
import { getWeek } from "@/lib/training";
import { NoteForm } from "./NoteForm";

type Params = Promise<{ sheet: string; n: string }>;

export default async function DayPage({ params }: { params: Params }) {
  const { sheet: rawSheet, n } = await params;
  const sheet = decodeURIComponent(rawSheet);
  const week = await getWeek(sheet);
  const day = week?.days.find((d) => d.number === Number(n));
  if (!week || !day) notFound();

  const lifts = mainLifts(day.exercises);
  const extras = accessories(day.exercises);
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
        const name = (l.top ?? l.followup)!.name;
        const notes = [...new Set([l.top?.notes, l.followup?.notes].filter(Boolean))];
        return (
          <section key={i} className="pt-8">
            <h2 className="text-[22px] font-semibold">{name}</h2>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <SetSlot label="Top set" exercise={l.top} />
              <SetSlot label="Follow-up" exercise={l.followup} />
            </div>
            {notes.map((note) => (
              <p key={note} className="text-soft mt-3 text-[16px] leading-snug">
                {note}
              </p>
            ))}
          </section>
        );
      })}

      {extras.length > 0 && (
        <details className="border-line group mt-8 border-t">
          <summary className="hover:text-soft flex min-h-14 cursor-pointer list-none items-center justify-between text-[19px] font-semibold">
            {extras.length} {extras.length === 1 ? "accessory" : "accessories"}
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="transition-transform group-open:rotate-180"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <ul className="pb-4">
            {extras.map((e) => (
              <li key={e.id} className="border-line border-t py-3">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[17px]">{e.name}</span>
                  <span className="font-display text-[20px] font-bold whitespace-nowrap">
                    {accessoryLine(e)}
                  </span>
                </div>
                {e.notes && <p className="text-muted mt-1 text-[15px] leading-snug">{e.notes}</p>}
              </li>
            ))}
          </ul>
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

/** Video placeholder (Phase 4 adds upload and playback) with the prescription under it. */
function SetSlot({ label, exercise }: { label: string; exercise: Exercise | null }) {
  if (!exercise) return <div />;
  return (
    <div>
      <div className="bg-surface flex aspect-[9/8] items-center justify-center rounded-2xl">
        <span className="text-muted text-[14px]">No video yet</span>
      </div>
      <p className="text-muted mt-2 text-[15px]">{label}</p>
      <p className="font-display text-[24px] leading-tight font-bold">{setLine(exercise)}</p>
    </div>
  );
}

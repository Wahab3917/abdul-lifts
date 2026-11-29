import Link from "next/link";
import { actualLine, mainLifts, setLine } from "@/lib/sets";
import type { SetExercise, WeekData } from "@/lib/training";

/** What the coach sees of a set: its video's numbers, or the plan with "Not filmed". */
function line(e: SetExercise) {
  if (!e.video) return null;
  return (
    actualLine(
      {
        actual_kg: e.video.actual_kg === null ? null : Number(e.video.actual_kg),
        actual_reps: e.video.actual_reps,
        actual_rpe: null,
      },
      e.sets,
    ) ?? setLine(e)
  );
}

/** "Reviewed", "2 to review" or "Not started", from the sets the coach can see. */
export function coachDayStatus(exercises: SetExercise[]) {
  const filmed = exercises.filter((e) => e.role !== "accessory" && e.video);
  if (filmed.length === 0) return "Not started";
  const open = filmed.filter((e) => !(e.video?.reviews ?? []).length).length;
  return open > 0 ? `${open} to review` : "Reviewed";
}

/** Desktop left column of the review screen: the video's week, day by day. */
export function WeekColumn({ week, currentVideoId }: { week: WeekData; currentVideoId: string }) {
  const block = week.block.kind === "deload" ? `After Cycle ${week.block.number}` : week.block.name;
  const title = week.block.kind === "deload" ? "Deload" : `Week ${week.number}`;
  return (
    <nav aria-label={`${block}, ${title}`}>
      <p className="text-muted text-[15px]">{block}</p>
      <h2 className="font-display text-[44px] leading-none font-extrabold uppercase">{title}</h2>
      {week.days.map((day) => {
        const sets = mainLifts(day.exercises).flatMap((l) => [l.top, l.followup]).filter(Boolean) as SetExercise[];
        return (
          <section key={day.id} className="border-line mt-5 border-t pt-4">
            <div className="flex items-baseline justify-between">
              <h3 className="text-[17px] font-semibold">Day {day.number}</h3>
              <span className="text-muted text-[14px]">{coachDayStatus(day.exercises)}</span>
            </div>
            <ul className="mt-1">
              {sets.map((e) => {
                const label = `${e.name} ${e.role === "top" ? "top set" : "follow-up"}`;
                const l = line(e);
                const current = e.video?.id === currentVideoId;
                const body = (
                  <>
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    <span className="font-display text-[17px] font-bold whitespace-nowrap">{l ?? "Not filmed"}</span>
                  </>
                );
                return (
                  <li key={e.id}>
                    {e.video ? (
                      <Link
                        href={`/coach/review/${e.video.id}`}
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
        );
      })}
    </nav>
  );
}

import Link from "next/link";
import { LifterIllustration } from "@/components/LifterIllustration";
import { PageContainer } from "@/components/PageContainer";
import { WeekSection } from "@/components/WeekSection";
import { Wordmark } from "@/components/Wordmark";
import { getLifterHome, getPublicHome, kg, total } from "@/lib/home-data";
import { getCurrentSheet } from "@/lib/training";
import { getQueue } from "@/lib/reviews";
import { createClient } from "@/lib/supabase/server";

/** Reviews Abdul hasn't opened yet, newest first, with "Squat, top set" for the newest. */
async function getNewReviews() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select(
      "id, video_id, updated_at, videos(exercises(name, role), peak_attempts!videos_peak_attempt_id_fkey(lift, attempt, peaks(name, blocks(number))))",
    )
    .is("seen_at", null)
    .order("updated_at", { ascending: false });
  return (data ?? []).map((r) => {
    const v = r.videos as unknown as {
      exercises: { name: string; role: string } | null;
      peak_attempts: { lift: string; attempt: number; peaks: { name: string; blocks: { number: number } | null } | null } | null;
    } | null;
    const e = v?.exercises;
    const a = v?.peak_attempts;
    if (a?.peaks?.blocks) {
      return {
        href: `/peaks/${a.peaks.blocks.number}/${a.lift}/${a.attempt}`,
        label: `${a.peaks.name}, ${a.lift}, ${["1st", "2nd", "3rd"][a.attempt - 1]} attempt`,
      };
    }
    return {
      href: `/videos/${r.video_id}`,
      label: e ? `${e.name}, ${e.role === "top" ? "top set" : "follow-up"}` : "A lift",
    };
  });
}

/** Sets waiting for the coach's review. */
async function countToReview(coachId: string) {
  const { toReview } = await getQueue(coachId);
  return toReview.length;
}

/**
 * Home: Abdul's illustration, training max total, maxes and this week. Abdul sees new
 * reviews; the coach sees the same page read-only, with what's waiting for them.
 */
export async function HomeView({ coachId }: { coachId?: string }) {
  const coach = !!coachId;
  const [{ blockName, maxes, previous, week }, publicHome, sheet, newReviews, waiting] = await Promise.all([
    getLifterHome(),
    getPublicHome(),
    getCurrentSheet(),
    coach ? Promise.resolve([]) : getNewReviews(),
    coachId ? countToReview(coachId) : Promise.resolve(0),
  ]);
  const totalKg = maxes ? total(maxes) : null;
  const gain = totalKg !== null && previous ? totalKg - previous.total : null;

  return (
    <PageContainer wide>
      <header className="flex items-center justify-between">
        <h1>
          <Wordmark />
        </h1>
        <Link
          href={coach ? "/coach/settings" : "/settings"}
          aria-label="Settings"
          className="hover:text-soft -mr-2 flex size-11 items-center justify-center active:opacity-70"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
          </svg>
        </Link>
      </header>

      <div className="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16">
        <LifterIllustration className="mt-8 lg:sticky lg:top-8" deadliftKg={publicHome?.peak?.deadlift} />

        <div>
          {maxes && totalKg !== null ? (
            <>
              <section className="mt-10 lg:mt-8">
                <p className="flex items-baseline gap-3">
                  <span className="font-display text-[88px] leading-[0.85] font-extrabold">
                    {kg(totalKg)}
                  </span>
                  <span className="text-muted text-[15px]">kg total</span>
                </p>
                <p className="text-muted mt-3 text-[15px]">
                  Training maxes for {blockName}
                  {gain !== null && previous
                    ? `, ${gain >= 0 ? "up" : "down"} ${kg(Math.abs(gain))} kg on ${previous.blockName}.`
                    : "."}
                </p>
              </section>

              <ul className="border-line mt-6 grid grid-cols-3 border-y">
                {(
                  [
                    ["Squat", maxes.squat],
                    ["Bench", maxes.bench],
                    ["Deadlift", maxes.deadlift],
                  ] as const
                ).map(([lift, value], i) => (
                  <li key={lift} className={`py-4 ${i > 0 ? "border-line border-l pl-4" : ""}`}>
                    <p className="text-soft text-[15px]">{lift}</p>
                    <p className="font-display mt-1 text-[30px] leading-none font-bold">
                      {kg(value)}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted mt-10 text-[15px]">
              No training maxes for the current block yet.
            </p>
          )}

          {waiting > 0 && (
            <Link
              href="/coach"
              className="bg-surface hover:bg-line mt-8 flex min-h-16 items-center justify-between gap-4 rounded-2xl px-4 py-3 transition-colors active:scale-[0.99]"
            >
              <span className="text-[17px] font-semibold">{waiting} to review</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted shrink-0" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
          )}

          {newReviews.length > 0 && (
            <Link
              href={newReviews[0].href}
              className="bg-surface hover:bg-line mt-8 flex min-h-16 items-center justify-between gap-4 rounded-2xl px-4 py-3 transition-colors active:scale-[0.99]"
            >
              <span>
                <span className="block text-[17px] font-semibold">
                  {newReviews.length === 1 ? "1 new review" : `${newReviews.length} new reviews`}
                </span>
                <span className="text-muted block text-[15px]">{newReviews[0].label}</span>
              </span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted shrink-0" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
          )}

          {week && <WeekSection
              week={week}
              title="This week"
              sheet={sheet ?? undefined}
              base={coach ? "/coach/program" : "/training"}
            />}
        </div>
      </div>
    </PageContainer>
  );
}

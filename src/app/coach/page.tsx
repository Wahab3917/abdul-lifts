import Link from "next/link";
import { connection } from "next/server";
import { AccountLinks } from "@/components/AccountLinks";
import { LightsDots } from "@/components/LightsDots";
import { PageContainer } from "@/components/PageContainer";
import { VideoThumb } from "@/components/VideoThumb";
import { requireCoach } from "@/lib/auth";
import { getQueue } from "@/lib/reviews";
import { clock } from "@/lib/time";

/** Review queue: sets waiting for Wasiq, then this week's reviewed ones. */
export default async function CoachQueuePage() {
  // Signs video links (reads the clock), so it renders per request.
  await connection();
  const coach = await requireCoach();
  const { weekLabel, toReview, reviewed } = await getQueue(coach.id);
  const n = toReview.length;

  return (
    <PageContainer className="lg:pt-10">
      <p className="text-muted mt-6 text-[17px]">Abdul{weekLabel ? `, ${weekLabel}` : ""}</p>
      <h1 className="font-display text-[56px] leading-[0.95] font-extrabold uppercase">
        {n === 0 ? "All reviewed" : `${n} to review`}
      </h1>

      {n > 0 && (
        <ul className="mt-6">
          {toReview.map((item) => (
            <li key={item.videoId} className="border-line border-b last:border-b-0">
              <Link
                href={`/coach/review/${item.videoId}`}
                className="hover:bg-surface -mx-3 flex items-center gap-4 rounded-xl px-3 py-3 transition-colors active:scale-[0.99]"
              >
                <span className="bg-surface relative aspect-[3/4] w-16 shrink-0 overflow-hidden rounded-xl">
                  <VideoThumb posterUrl={item.posterUrl} videoUrl={item.videoUrl} />
                  {item.durationS !== null && (
                    <span className="bg-iron/70 absolute bottom-1 left-1 rounded px-1 text-[12px] font-semibold">
                      {clock(item.durationS)}
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-muted block text-[15px]">{item.where}</span>
                  <span className="block text-[17px] font-semibold">{item.title}</span>
                  <span className="text-soft block truncate text-[15px]">
                    {item.note ? `“${item.note}”` : "No note"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {n === 0 && <p className="text-muted mt-3 text-[17px]">New sets show up here once Abdul sends them.</p>}

      {reviewed.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[19px] font-semibold">Reviewed</h2>
          <ul className="mt-2">
            {reviewed.map((item) => (
              <li key={item.videoId} className="border-line border-b last:border-b-0">
                <Link
                  href={`/coach/review/${item.videoId}`}
                  className="hover:bg-surface -mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-3 transition-colors"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[17px]">{item.title}</span>
                    <span className="text-muted block text-[15px]">{item.where}</span>
                  </span>
                  <LightsDots lights={item.review?.lights ?? null} />
                  <span className="font-display w-8 text-right text-[28px] leading-none font-bold">
                    {item.review?.technique ?? "–"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-muted mt-8 text-[15px]">Videos play in the browser and don’t save to your phone.</p>
      <div className="border-line mt-8 border-t pt-6">
        <AccountLinks />
      </div>
    </PageContainer>
  );
}

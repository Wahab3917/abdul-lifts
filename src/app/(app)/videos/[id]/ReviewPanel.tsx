"use client";

import { useEffect } from "react";
import { LightsDots } from "@/components/LightsDots";
import { seekPlayer } from "@/components/player/Player";
import { clock } from "@/lib/time";
import { markReviewsSeen } from "./actions";

export type LiftReview = {
  id: string;
  coachName: string;
  when: string;
  lights: boolean[] | null;
  lightsText: string | null;
  technique: number | null;
  tags: string[];
  remark: string | null;
  nextIdea: string | null;
  markers: { t: number; text: string }[];
  unseen: boolean;
};

/**
 * The coach's review on Abdul's Lift screen. Markers jump the video to that moment.
 * Opening the screen marks the review as seen (clears "new review" on Home).
 */
export function ReviewPanel({ review }: { review: LiftReview }) {
  useEffect(() => {
    if (review.unseen) void markReviewsSeen([review.id]);
  }, [review.id, review.unseen]);

  return (
    <section className="bg-surface mt-6 rounded-2xl p-4" aria-label={`Review from ${review.coachName}`}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[19px] font-semibold">Review from {review.coachName}</h2>
        <span className="text-muted text-[14px]">{review.when}</span>
      </div>

      {(review.lights || review.technique !== null) && (
        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LightsDots lights={review.lights} />
            {review.lightsText && <span className="text-soft text-[15px]">{review.lightsText}</span>}
          </div>
          {review.technique !== null && (
            <p className="font-display text-[36px] leading-none font-bold" aria-label={`Technique ${review.technique} of 10`}>
              {review.technique}
              <span className="text-muted text-[18px]">/10</span>
            </p>
          )}
        </div>
      )}

      {review.tags.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {review.tags.map((t) => (
            <li key={t} className="border-line rounded-full border px-3 py-1 text-[15px]">
              {t}
            </li>
          ))}
        </ul>
      )}

      {review.remark && <p className="mt-4 text-[17px] leading-relaxed whitespace-pre-line">{review.remark}</p>}

      {review.markers.length > 0 && (
        <ul className="mt-3">
          {review.markers.map((m, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => seekPlayer(m.t)}
                className="hover:bg-line -mx-2 flex min-h-11 w-full items-baseline gap-3 rounded-lg px-2 py-2 text-left"
              >
                <span className="text-red font-display text-[20px] font-bold">{clock(m.t)}</span>
                <span className="text-[16px]">{m.text || "Marked moment"}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {review.nextIdea && (
        <div className="mt-4">
          <p className="text-muted text-[15px]">For next session</p>
          <p className="mt-1 text-[17px] leading-relaxed">{review.nextIdea}</p>
        </div>
      )}
    </section>
  );
}

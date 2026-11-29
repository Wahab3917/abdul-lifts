import "server-only";
import { actualLine, setLine, type Exercise } from "@/lib/sets";
import { createClient } from "@/lib/supabase/server";
import { signedVideoUrl } from "@/lib/video-urls";

export type Marker = { t: number; text: string };

export type Review = {
  id: string;
  video_id: string;
  coach_id: string;
  lights: boolean[] | null;
  technique: number | null;
  tags: string[];
  remark: string | null;
  next_idea: string | null;
  markers: Marker[];
  seen_at: string | null;
  updated_at: string;
};

export const REVIEW_FIELDS = "id, video_id, coach_id, lights, technique, tags, remark, next_idea, markers, seen_at, updated_at";

/** The tags from the design, always offered. Tags the coach has used before are added. */
export const DEFAULT_TAGS = ["Slow lockout", "Bar drifted", "Brace", "Depth", "Speed off the floor", "Great rep"];

type Block = { kind: "cycle" | "deload" | "peak"; number: number; name: string; sort_order: number };
type Week = { sheet_name: string; number: number; position: number; is_current: boolean; blocks: Block };

/** "Cycle 3 Week 2", "Deload 1". */
export function weekName(w: { number: number; blocks: Pick<Block, "kind" | "number" | "name"> }) {
  return w.blocks.kind === "deload" ? `Deload ${w.blocks.number}` : `${w.blocks.name} Week ${w.number}`;
}

/** "Good lift, 2 of 3 white." */
export function lightsLine(lights: (boolean | null)[] | null) {
  if (!lights || lights.some((l) => l === null)) return null;
  const white = lights.filter(Boolean).length;
  return white >= 2 ? `Good lift, ${white} of 3 white.` : `No lift, ${3 - white} of 3 red.`;
}

export type QueueItem = {
  videoId: string;
  posterUrl: string | null;
  videoUrl: string | null;
  durationS: number | null;
  /** "Day 2, top set" (with the week when it isn't the current one). */
  where: string;
  /** "Deficit deadlift 75 × 3 @ 8": what was lifted, else the plan. */
  title: string;
  note: string | null;
  review: { lights: boolean[] | null; technique: number | null } | null;
  current: boolean;
};

type RawVideo = {
  id: string;
  poster_key: string | null;
  r2_key: string;
  duration_s: number | null;
  actual_kg: number | null;
  actual_reps: number | null;
  actual_rpe: number | null;
  lifter_note: string | null;
  exercises: Exercise & { days: { number: number; weeks: Week } };
  reviews: { coach_id: string; lights: boolean[] | null; technique: number | null }[] | null;
};

/**
 * The coach's queue: every sent, uploaded set they haven't reviewed (programme order),
 * and this week's reviewed sets. Row-level access already limits the coach to sent,
 * uploaded videos.
 */
export async function getQueue(coachId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("videos")
    .select(
      `id, poster_key, r2_key, duration_s, actual_kg, actual_reps, actual_rpe, lifter_note,
       exercises!inner(id, position, name, role, weight_kg, weight_raw, percent, backoff_percent, rpe, rpe_text, sets, reps, notes, flagged,
         days!inner(number, weeks!inner(sheet_name, number, position, is_current, blocks!inner(kind, number, name, sort_order)))),
       reviews(coach_id, lights, technique)`,
    )
    .not("sent_at", "is", null)
    .not("uploaded_at", "is", null);

  const videos = ((data ?? []) as unknown as RawVideo[]).sort((a, b) => {
    const wa = a.exercises.days.weeks;
    const wb = b.exercises.days.weeks;
    return (
      wa.blocks.sort_order - wb.blocks.sort_order ||
      wa.position - wb.position ||
      a.exercises.days.number - b.exercises.days.number ||
      a.exercises.position - b.exercises.position
    );
  });

  const items = videos.map((v): QueueItem => {
    const e = v.exercises;
    const week = e.days.weeks;
    const actual = actualLine(
      {
        actual_kg: v.actual_kg === null ? null : Number(v.actual_kg),
        actual_reps: v.actual_reps,
        actual_rpe: v.actual_rpe === null ? null : Number(v.actual_rpe),
      },
      e.sets,
    );
    const mine = (v.reviews ?? []).find((r) => r.coach_id === coachId) ?? null;
    const set = e.role === "top" ? "top set" : "follow-up";
    return {
      videoId: v.id,
      posterUrl: v.poster_key ? signedVideoUrl(v.poster_key) : null,
      videoUrl: v.poster_key ? null : signedVideoUrl(v.r2_key),
      durationS: v.duration_s === null ? null : Number(v.duration_s),
      where: `${week.is_current ? "" : `${weekName(week)}, `}Day ${e.days.number}, ${set}`,
      title: `${e.name} ${actual ?? setLine(e)}`,
      note: v.lifter_note,
      review: mine ? { lights: mine.lights, technique: mine.technique } : null,
      current: week.is_current,
    };
  });

  // Meet attempts sent for review, after the training sets.
  const { data: attemptVideos } = await supabase
    .from("videos")
    .select(
      `id, poster_key, r2_key, duration_s, lifter_note,
       peak_attempts!videos_peak_attempt_id_fkey!inner(lift, attempt, kg, planned_kg, peaks!inner(name, blocks!inner(sort_order))),
       reviews(coach_id, lights, technique)`,
    )
    .not("sent_at", "is", null)
    .not("uploaded_at", "is", null);
  type RawAttemptVideo = {
    id: string;
    poster_key: string | null;
    r2_key: string;
    duration_s: number | null;
    lifter_note: string | null;
    peak_attempts: {
      lift: "squat" | "bench" | "deadlift";
      attempt: number;
      kg: number | null;
      planned_kg: number | null;
      peaks: { name: string; blocks: { sort_order: number } };
    };
    reviews: RawVideo["reviews"];
  };
  const ord = ["1st", "2nd", "3rd"];
  const attemptItems = ((attemptVideos ?? []) as unknown as RawAttemptVideo[])
    .sort(
      (a, b) =>
        a.peak_attempts.peaks.blocks.sort_order - b.peak_attempts.peaks.blocks.sort_order ||
        a.peak_attempts.lift.localeCompare(b.peak_attempts.lift) ||
        a.peak_attempts.attempt - b.peak_attempts.attempt,
    )
    .map((v): QueueItem => {
      const pa = v.peak_attempts;
      const kg = pa.kg ?? pa.planned_kg;
      const name = pa.lift.charAt(0).toUpperCase() + pa.lift.slice(1);
      const mine = (v.reviews ?? []).find((r) => r.coach_id === coachId) ?? null;
      return {
        videoId: v.id,
        posterUrl: v.poster_key ? signedVideoUrl(v.poster_key) : null,
        videoUrl: v.poster_key ? null : signedVideoUrl(v.r2_key),
        durationS: v.duration_s === null ? null : Number(v.duration_s),
        where: `${pa.peaks.name}, ${ord[pa.attempt - 1]} attempt`,
        title: `${name}${kg === null ? "" : ` ${Number(kg)}`}`,
        note: v.lifter_note,
        review: mine ? { lights: mine.lights, technique: mine.technique } : null,
        // Attempts show under Reviewed alongside this week's sets.
        current: true,
      };
    });
  items.push(...attemptItems);

  const { data: currentWeek } = await supabase
    .from("weeks")
    .select("number, blocks(kind, number, name)")
    .eq("is_current", true)
    .maybeSingle();

  return {
    weekLabel: currentWeek ? weekName(currentWeek as unknown as Week) : null,
    toReview: items.filter((i) => !i.review),
    reviewed: items.filter((i) => i.review && i.current),
  };
}

/** The coach's own review of a video, if any. */
export async function getMyReview(videoId: string, coachId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reviews")
    .select(REVIEW_FIELDS)
    .eq("video_id", videoId)
    .eq("coach_id", coachId)
    .maybeSingle();
  return (data as Review | null) ?? null;
}

/** The design's tags plus any the coach has typed before, most used first. */
export async function knownTags(coachId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("tags").eq("coach_id", coachId);
  const counts = new Map<string, number>();
  for (const r of data ?? []) for (const t of (r.tags as string[]) ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  const custom = [...counts.entries()]
    .filter(([t]) => !DEFAULT_TAGS.includes(t))
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t);
  return [...DEFAULT_TAGS, ...custom];
}

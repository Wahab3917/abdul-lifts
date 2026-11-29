import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Lift = "squat" | "bench" | "deadlift";
export const LIFTS: Lift[] = ["squat", "bench", "deadlift"];
export const LIFT_NAMES: Record<Lift, string> = { squat: "Squat", bench: "Bench", deadlift: "Deadlift" };
export const ORDINALS = ["1st", "2nd", "3rd"] as const;
export const ORDINAL_WORDS = ["first", "second", "third"] as const;

export type AttemptVideo = {
  id: string;
  r2_key: string;
  poster_key: string | null;
  duration_s: number | null;
  sent_at: string | null;
  uploaded_at: string | null;
  lifter_note: string | null;
  reviews: {
    id: string;
    lights: boolean[] | null;
    technique: number | null;
    remark: string | null;
    next_idea: string | null;
    seen_at: string | null;
  }[] | null;
};

export type Attempt = {
  id: number;
  lift: Lift;
  attempt: 1 | 2 | 3;
  /** What was actually taken (Abdul), else null. */
  kg: number | null;
  planned_kg: number | null;
  planned_alt_kg: number[];
  flagged: boolean;
  planned_raw: string | null;
  lights: boolean[] | null;
  red_reasons: (string | null)[] | null;
  video: AttemptVideo | null;
};

export type Peak = {
  id: number | null;
  number: number;
  name: string;
  sortOrder: number;
  bodyweight: number | null;
  best: Record<Lift, number | null>;
  notes: string[];
  attempts: Attempt[];
};

/** The weight to show for an attempt: what was taken, else the plan. */
export const attemptKg = (a: Pick<Attempt, "kg" | "planned_kg">) => a.kg ?? a.planned_kg;

/** Good lift: two or three white lights. Null until judged. */
export function goodLift(lights: boolean[] | null) {
  if (!lights || lights.length !== 3) return null;
  return lights.filter(Boolean).length >= 2;
}

/** "105 or 115" when the 3rd has a backup choice. */
export function plannedText(a: Pick<Attempt, "planned_kg" | "planned_alt_kg">) {
  if (a.planned_kg === null) return null;
  return [a.planned_kg, ...a.planned_alt_kg].map((n) => kgText(n)).join(" or ");
}

export const kgText = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** The heaviest good lift of a lift's attempts, or null. */
export function bestAttempt(attempts: Attempt[], lift: Lift) {
  const good = attempts.filter((a) => a.lift === lift && a.kg !== null && goodLift(a.lights));
  return good.sort((x, y) => (y.kg ?? 0) - (x.kg ?? 0))[0] ?? null;
}

const ATTEMPT_FIELDS = `id, lift, attempt, kg, planned_kg, planned_alt_kg, planned_raw, flagged, lights, red_reasons, removed_at,
  video:videos!peak_attempts_video_id_fkey(id, r2_key, poster_key, duration_s, sent_at, uploaded_at, lifter_note,
    reviews(id, lights, technique, remark, next_idea, seen_at))`;

type RawAttempt = Omit<Attempt, "kg" | "planned_kg" | "planned_alt_kg"> & {
  kg: number | null;
  planned_kg: number | null;
  planned_alt_kg: number[] | null;
  removed_at: string | null;
};

/**
 * Every peak block (Peak 1, Peak 2, ...) with its attempts. A peak block without a
 * peaks row yet (no tab synced) still shows, with no attempts. RLS applies: the coach
 * gets attempt videos only once sent and uploaded.
 */
export async function getPeaks(): Promise<Peak[]> {
  const supabase = await createClient();
  const { data: blocks } = await supabase
    .from("blocks")
    .select(`number, name, sort_order, peaks(id, name, bodyweight_kg, squat_kg, bench_kg, deadlift_kg, notes, peak_attempts(${ATTEMPT_FIELDS}))`)
    .eq("kind", "peak")
    .order("sort_order");

  return (blocks ?? []).map((b) => {
    type RawPeak = {
      id: number;
      bodyweight_kg: number | null;
      squat_kg: number | null;
      bench_kg: number | null;
      deadlift_kg: number | null;
      notes: string[] | null;
      peak_attempts: RawAttempt[] | null;
    };
    // block_id is unique, so PostgREST gives one object (or null), not a list.
    const embedded = b.peaks as unknown as RawPeak | RawPeak[] | null;
    const p = Array.isArray(embedded) ? embedded[0] : (embedded ?? undefined);
    const n = (x: number | null | undefined) => (x === null || x === undefined ? null : Number(x));
    const attempts: Attempt[] = (p?.peak_attempts ?? [])
      .filter((a) => !a.removed_at)
      .map((a) => ({
        ...a,
        kg: n(a.kg),
        planned_kg: n(a.planned_kg),
        planned_alt_kg: (a.planned_alt_kg ?? []).map(Number),
        video: a.video && a.video.uploaded_at ? a.video : null,
      }))
      .sort((x, y) => LIFTS.indexOf(x.lift) - LIFTS.indexOf(y.lift) || x.attempt - y.attempt);
    return {
      id: p?.id ?? null,
      number: b.number,
      name: b.name,
      sortOrder: b.sort_order,
      bodyweight: n(p?.bodyweight_kg),
      best: { squat: n(p?.squat_kg), bench: n(p?.bench_kg), deadlift: n(p?.deadlift_kg) },
      notes: p?.notes ?? [],
      attempts,
    };
  });
}

export type MaxTotal = { label: string; squat: number; bench: number; deadlift: number; total: number; kind: "past" | "current" | "next" };

/**
 * Training max totals per cycle for the chart: each cycle's maxes (its last week with
 * all three), the current cycle highlighted, and the next block from the deload after
 * it (deloads already carry the next cycle's maxes). Cycle 1 has no maxes, so no bar.
 */
export async function getMaxTotals(): Promise<MaxTotal[]> {
  const supabase = await createClient();
  const { data: weeks } = await supabase
    .from("weeks")
    .select("position, is_current, max_squat, max_bench, max_deadlift, blocks(kind, number, name, sort_order)")
    .is("removed_at", null);

  type W = {
    position: number;
    is_current: boolean;
    max_squat: number | null;
    max_bench: number | null;
    max_deadlift: number | null;
    blocks: { kind: string; number: number; name: string; sort_order: number };
  };
  const rows = (weeks ?? []) as unknown as W[];
  const current = rows.find((w) => w.is_current) ?? null;
  const full = (w: W) => w.max_squat !== null && w.max_bench !== null && w.max_deadlift !== null;

  const byBlock = new Map<number, W>();
  for (const w of rows.filter((x) => x.blocks.kind === "cycle" && full(x))) {
    const prev = byBlock.get(w.blocks.sort_order);
    if (!prev || w.position > prev.position) byBlock.set(w.blocks.sort_order, w);
  }

  const bar = (w: W, label: string, kind: MaxTotal["kind"]): MaxTotal => {
    const s = Number(w.max_squat);
    const b = Number(w.max_bench);
    const d = Number(w.max_deadlift);
    return { label, squat: s, bench: b, deadlift: d, total: s + b + d, kind };
  };

  const currentCycleOrder =
    current && current.blocks.kind === "cycle"
      ? current.blocks.sort_order
      : // In a deload or peak: the cycle before it is the "current" one.
        Math.max(-1, ...[...byBlock.keys()].filter((o) => !current || o < current.blocks.sort_order));

  const bars = [...byBlock.entries()]
    .sort((a, b) => a[0] - b[0])
    .filter(([order]) => order <= currentCycleOrder)
    .map(([order, w]) => bar(w, w.blocks.name, order === currentCycleOrder ? "current" : "past"));

  // Next block: the deload that follows the current cycle, if its maxes are new.
  const deload = rows
    .filter((w) => w.blocks.kind === "deload" && w.blocks.sort_order > currentCycleOrder && full(w))
    .sort((a, b) => a.blocks.sort_order - b.blocks.sort_order)[0];
  const last = bars[bars.length - 1];
  if (deload && (!last || bar(deload, "", "next").total !== last.total)) bars.push(bar(deload, "Next block", "next"));
  return bars;
}

/** "Four weeks of Cycle 3 left, then the deload, then the peak." for the next peak. */
export function peakCountdown(week: {
  block_name: string;
  weeks_in_block: number;
  position_in_block: number;
  upcoming: { kind: string; name: string }[];
} | null) {
  if (!week) return null;
  const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  const left = Math.max(0, week.weeks_in_block - week.position_in_block);
  const count = left === 0 ? null : `${words[left] ?? left} ${left === 1 ? "week" : "weeks"} of ${week.block_name} left`;
  const steps = week.upcoming.map((u) => (u.kind === "deload" ? "the deload" : u.kind === "peak" ? "the peak" : u.name));
  const peakAt = week.upcoming.findIndex((u) => u.kind === "peak");
  if (peakAt < 0) return null;
  const path = steps.slice(0, peakAt + 1);
  const parts = [count, ...path.map((s, i) => (i === 0 && !count ? s : `then ${s}`))].filter(Boolean) as string[];
  const text = parts.join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

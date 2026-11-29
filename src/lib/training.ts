import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Exercise } from "@/lib/sets";

const VIDEO_FIELDS =
  "id, r2_key, poster_key, duration_s, uploaded_at, sent_at, actual_kg, actual_reps, actual_rpe, lifter_note, created_at, reviews(id, lights, technique, seen_at)";

/** Enough of a review to show its lights and score on a tile or a row. */
export type ReviewSummary = {
  id: string;
  lights: boolean[] | null;
  technique: number | null;
  seen_at: string | null;
};

/** A finished video for a set. */
export type VideoSummary = {
  id: string;
  r2_key: string;
  poster_key: string | null;
  duration_s: number | null;
  uploaded_at: string | null;
  sent_at: string | null;
  actual_kg: number | null;
  actual_reps: number | null;
  actual_rpe: number | null;
  lifter_note: string | null;
  created_at: string;
  reviews: ReviewSummary[] | null;
};

export type SetExercise = Exercise & {
  /** Uploaded videos for this set (0 or 1). */
  videoCount: number;
  /** The set's video, once uploaded. */
  video: VideoSummary | null;
  /** The latest upload for this set never finished. */
  unfinishedUpload: boolean;
};

const EXERCISE_FIELDS =
  "id, position, name, role, weight_kg, weight_raw, percent, backoff_percent, rpe, rpe_text, sets, reps, notes, flagged, removed_at, videos(" +
  VIDEO_FIELDS +
  ")";

type Block = { id: number; kind: "cycle" | "deload" | "peak"; number: number; name: string };

export type DayData = {
  id: number;
  number: number;
  label: string | null;
  lifter_note: string | null;
  session_rpe: number | null;
  exercises: SetExercise[];
};

export type WeekData = {
  id: number;
  sheet_name: string;
  number: number;
  is_current: boolean;
  block: Block;
  days: DayData[];
};

type RawExercise = Exercise & { removed_at: string | null; videos: VideoSummary[] | null };

/** One video per set: the newest finished upload, plus whether a newer one failed. */
function setVideo(videos: VideoSummary[]) {
  const byNewest = [...videos].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const video = byNewest.find((v) => v.uploaded_at) ?? null;
  const unfinishedUpload = !!byNewest[0] && !byNewest[0].uploaded_at;
  return { video, unfinishedUpload, videoCount: video ? 1 : 0 };
}
type RawDay = Omit<DayData, "exercises"> & { removed_at: string | null; exercises: RawExercise[] };

function cleanDays(days: RawDay[]): DayData[] {
  return days
    .filter((d) => !d.removed_at)
    .sort((a, b) => a.number - b.number)
    .map((d) => ({
      id: d.id,
      number: d.number,
      label: d.label,
      lifter_note: d.lifter_note,
      session_rpe: d.session_rpe,
      exercises: d.exercises
        .filter((e) => !e.removed_at)
        .map((e) => {
          const { videos, ...rest } = e;
          return { ...rest, ...setVideo(videos ?? []) };
        }),
    }));
}

/** One tab with its days and exercises. Reads cookies (RLS applies). */
export async function getWeek(sheetName: string): Promise<WeekData | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("weeks")
    .select(
      `id, sheet_name, number, is_current, removed_at,
       blocks(id, kind, number, name),
       days(id, number, label, lifter_note, session_rpe, removed_at, exercises(${EXERCISE_FIELDS}))`,
    )
    .eq("sheet_name", sheetName)
    .maybeSingle();
  if (!data || data.removed_at) return null;

  return {
    id: data.id,
    sheet_name: data.sheet_name,
    number: data.number,
    is_current: data.is_current,
    block: data.blocks as unknown as Block,
    days: cleanDays((data.days ?? []) as unknown as RawDay[]),
  };
}

export type WeekTab = { sheet_name: string; label: string; is_current: boolean };

/** Tabs for a cycle: its weeks (W1…W6) plus the deload that follows it (DL). */
export async function getWeekTabs(block: Block): Promise<WeekTab[]> {
  const supabase = await createClient();
  const { data: blocks } = await supabase
    .from("blocks")
    .select("id, kind")
    .eq("number", block.number)
    .in("kind", ["cycle", "deload"]);
  const ids = (blocks ?? []).map((b) => b.id);
  if (ids.length === 0) return [];

  const { data: weeks } = await supabase
    .from("weeks")
    .select("sheet_name, number, position, is_current, blocks(kind)")
    .in("block_id", ids)
    .is("removed_at", null);

  const kindOf = (w: { blocks: unknown }) => (w.blocks as { kind: string } | null)?.kind;
  return (weeks ?? [])
    .sort((a, b) => {
      const ka = kindOf(a) === "deload" ? 1 : 0;
      const kb = kindOf(b) === "deload" ? 1 : 0;
      return ka - kb || a.position - b.position;
    })
    .map((w) => ({
      sheet_name: w.sheet_name,
      label: kindOf(w) === "deload" ? "DL" : `W${w.number}`,
      is_current: w.is_current,
    }));
}

/** Cycles that have weeks, for switching between them. */
export async function getCycles() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("blocks")
    .select("number, name, sort_order, weeks!inner(sheet_name, position, removed_at)")
    .eq("kind", "cycle")
    .is("weeks.removed_at", null)
    .order("sort_order");
  return (data ?? []).map((b) => {
    const weeks = (b.weeks as { sheet_name: string; position: number }[]).sort(
      (x, y) => x.position - y.position,
    );
    return { number: b.number, name: b.name, firstSheet: weeks[0]?.sheet_name };
  });
}

export async function getCurrentSheet() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("weeks")
    .select("sheet_name")
    .eq("is_current", true)
    .maybeSingle();
  return data?.sheet_name ?? null;
}

export async function getLastSync() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sync_runs")
    .select("started_at, finished_at, ok, error")
    .not("finished_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

/** "Day 1 squat at 650 and 585 kg" for each day with sheet typos. */
export function flagWarnings(week: WeekData) {
  const lines: { raw: string; shown: string; where: string }[] = [];
  for (const day of week.days) {
    const flagged = day.exercises.filter((e) => e.flagged).sort((a, b) => a.position - b.position);
    if (flagged.length === 0) continue;
    const name = flagged[0].name.toLowerCase();
    const fmt = (n: number | null) =>
      n === null ? "?" : Number.isInteger(Number(n)) ? String(Number(n)) : Number(n).toFixed(1);
    const join = (xs: string[]) =>
      xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
    lines.push({
      where: `Day ${day.number} ${name}`,
      raw: join(flagged.map((e) => fmt(e.weight_raw))),
      shown: join(flagged.map((e) => fmt(e.weight_kg))),
    });
  }
  return lines;
}

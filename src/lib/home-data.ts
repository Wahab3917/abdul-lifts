import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hasSupabaseEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";

export type WeekDay = {
  number: number;
  lifts: string | null;
  total: number;
  filmed: number;
  reviewed: number;
};

export type CurrentWeek = {
  number: number;
  block_name: string;
  weeks_in_block: number;
  position_in_block: number;
  upcoming: { kind: "cycle" | "deload" | "peak"; name: string }[];
  days: WeekDay[];
};

export type PublicHome = {
  peak: {
    name: string;
    bodyweight_kg: number | null;
    squat: number;
    bench: number;
    deadlift: number;
  } | null;
  height_cm: number | null;
  week: CurrentWeek | null;
};

export const PUBLIC_HOME_TAG = "public-home";

/**
 * Everything the public home shows, from the public_home() database function.
 * Cached for hours; later phases call updateTag(PUBLIC_HOME_TAG) after changes.
 */
export async function getPublicHome(): Promise<PublicHome | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(PUBLIC_HOME_TAG);

  if (!hasSupabaseEnv) return null;
  const { data, error } = await createPublicClient().rpc("public_home");
  if (error) throw new Error(`public_home failed: ${error.message}`);
  return data as PublicHome;
}

type Maxes = { squat: number; bench: number; deadlift: number };

export type LifterHome = {
  blockName: string | null;
  maxes: Maxes | null;
  previous: { blockName: string; total: number } | null;
  week: CurrentWeek | null;
};

type WeekMaxes = {
  max_squat: number | null;
  max_bench: number | null;
  max_deadlift: number | null;
};

/** The tab's training maxes, or null if any are missing (e.g. Cycle 1). */
function maxesOf(w: WeekMaxes | null): Maxes | null {
  if (!w || w.max_squat === null || w.max_bench === null || w.max_deadlift === null) return null;
  return { squat: Number(w.max_squat), bench: Number(w.max_bench), deadlift: Number(w.max_deadlift) };
}

/** Lifter home: the current week's training maxes, the previous cycle's, and this week. Reads cookies. */
export async function getLifterHome(): Promise<LifterHome> {
  const supabase = await createClient();

  const [{ data: current }, { data: home }] = await Promise.all([
    supabase
      .from("weeks")
      .select("max_squat, max_bench, max_deadlift, blocks(name, sort_order)")
      .eq("is_current", true)
      .maybeSingle(),
    supabase.rpc("public_home"),
  ]);
  const block = current?.blocks as unknown as { name: string; sort_order: number } | null;

  // Compare with the last week of the cycle before this block.
  let previous: LifterHome["previous"] = null;
  if (block) {
    const { data: prevBlock } = await supabase
      .from("blocks")
      .select("id, name")
      .eq("kind", "cycle")
      .lt("sort_order", block.sort_order)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (prevBlock) {
      const { data: prevWeek } = await supabase
        .from("weeks")
        .select("max_squat, max_bench, max_deadlift")
        .eq("block_id", prevBlock.id)
        .is("removed_at", null)
        .not("max_squat", "is", null)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      const prevMaxes = maxesOf(prevWeek);
      if (prevMaxes) previous = { blockName: prevBlock.name, total: total(prevMaxes) };
    }
  }

  return {
    blockName: block?.name ?? null,
    maxes: maxesOf(current),
    previous,
    week: (home as PublicHome | null)?.week ?? null,
  };
}

export function total(m: Maxes) {
  return m.squat + m.bench + m.deadlift;
}

/** 302.5 → "302.5", 265 → "265" */
export function kg(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function dayStatus(day: WeekDay) {
  if (day.total > 0 && day.reviewed >= day.total) return "Reviewed";
  if (day.filmed === 0) return "Not started";
  if (day.filmed < day.total) return `${day.filmed} of ${day.total} filmed`;
  return "Filmed";
}

/** e.g. "Peak 2 after the deload" */
export function upcomingLabel(week: CurrentWeek) {
  const [next, after] = week.upcoming;
  if (!next) return null;
  if (next.kind === "deload" && after?.kind === "peak") return `${after.name} after the deload`;
  return `${next.name} next`;
}

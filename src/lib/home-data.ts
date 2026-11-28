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

/** Lifter home: training maxes for the current block plus this week. Reads cookies. */
export async function getLifterHome(): Promise<LifterHome> {
  const supabase = await createClient();

  const { data: current } = await supabase
    .from("weeks")
    .select("block_id, blocks(name, sort_order)")
    .eq("is_current", true)
    .maybeSingle();

  const block = current?.blocks as unknown as { name: string; sort_order: number } | null;

  const [{ data: maxes }, { data: previous }, { data: home }] = await Promise.all([
    current
      ? supabase
          .from("maxes")
          .select("squat, bench, deadlift")
          .eq("block_id", current.block_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    block
      ? supabase
          .from("blocks")
          .select("name, maxes!inner(squat, bench, deadlift)")
          .eq("kind", "cycle")
          .lt("sort_order", block.sort_order)
          .order("sort_order", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.rpc("public_home"),
  ]);

  const prevMaxes = previous
    ? ((Array.isArray(previous.maxes) ? previous.maxes[0] : previous.maxes) as Maxes | undefined)
    : undefined;

  return {
    blockName: block?.name ?? null,
    maxes: maxes ? toNumbers(maxes) : null,
    previous:
      previous && prevMaxes ? { blockName: previous.name, total: total(toNumbers(prevMaxes)) } : null,
    week: (home as PublicHome | null)?.week ?? null,
  };
}

function toNumbers(m: Maxes): Maxes {
  return { squat: Number(m.squat), bench: Number(m.bench), deadlift: Number(m.deadlift) };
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

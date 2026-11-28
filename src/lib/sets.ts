// Formatting and grouping for exercises as they come from the database.

export type Exercise = {
  id: number;
  position: number;
  name: string;
  role: "top" | "followup" | "accessory";
  weight_kg: number | null;
  weight_raw: number | null;
  percent: number | null;
  backoff_percent: number | null;
  rpe: number | null;
  rpe_text: string | null;
  sets: number | null;
  reps: string | null;
  notes: string | null;
  flagged: boolean;
};

export type MainLift = { top: Exercise | null; followup: Exercise | null };

const kg = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * One line for a set: "65 × 2", "58.5 × 5 ×3".
 * Without a weight (Cycle 1): "65% × 3", "−15% × 8 ×2".
 */
export function setLine(e: Exercise) {
  const reps = e.reps ?? "?";
  const sets = e.sets && e.sets > 1 ? ` ×${e.sets}` : "";
  let load: string;
  if (e.weight_kg !== null) load = kg(Number(e.weight_kg));
  else if (e.percent !== null) load = `${kg(Number(e.percent))}%`;
  else if (e.backoff_percent !== null) load = `−${kg(Number(e.backoff_percent))}%`;
  else if (e.rpe !== null) return `${reps}${sets} @ ${kg(Number(e.rpe))}`;
  else load = "?";
  return `${load} × ${reps}${sets}`;
}

/** Accessory line: "2 × 8 @ 9". */
export function accessoryLine(e: Exercise) {
  const parts = [`${e.sets ?? "?"} × ${e.reps ?? "?"}`];
  if (e.rpe !== null) parts.push(`@ ${kg(Number(e.rpe))}`);
  else if (e.rpe_text) parts.push(e.rpe_text);
  return parts.join(" ");
}

/** Pairs each top set with the follow-up after it (names can differ, e.g. deficit then normal deadlift). */
export function mainLifts(exercises: Exercise[]): MainLift[] {
  const sorted = [...exercises].sort((a, b) => a.position - b.position);
  const lifts: MainLift[] = [];
  for (const e of sorted) {
    if (e.role === "top") lifts.push({ top: e, followup: null });
    else if (e.role === "followup") {
      const open = lifts.find((l) => l.top && !l.followup);
      if (open) open.followup = e;
      else lifts.push({ top: null, followup: e });
    }
  }
  return lifts;
}

export function accessories(exercises: Exercise[]) {
  return exercises.filter((e) => e.role === "accessory").sort((a, b) => a.position - b.position);
}

/** Planned volume from the sheet: weight × sets × reps for main lifts with known numbers. */
export function plannedKg(exercises: Exercise[]) {
  return exercises.reduce((sum, e) => {
    const reps = Number(e.reps);
    if (e.role === "accessory" || e.weight_kg === null || !e.sets || !Number.isFinite(reps)) return sum;
    return sum + Number(e.weight_kg) * e.sets * reps;
  }, 0);
}

/** "Squat and paused bench", "2ct paused squat, Larsen bench and …" */
export function liftsTitle(lifts: MainLift[]) {
  const names = lifts.map((l, i) => {
    const name = (l.top ?? l.followup)!.name;
    return i === 0 ? name : name.charAt(0).toLowerCase() + name.slice(1);
  });
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

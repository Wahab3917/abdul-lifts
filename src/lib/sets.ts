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

/**
 * Sheet notes as the app shows them. Notes typed in capitals ("HIT DEPTH") become
 * sentence case ("Hit depth"); anything with lower case letters is left as typed.
 */
export function sheetText(text: string) {
  const t = text.trim();
  if (!/[A-Z]/.test(t) || /[a-z]/.test(t)) return t;
  const lower = t.toLowerCase();
  return lower.replace(/[a-z]/, (c) => c.toUpperCase());
}

/** 65 -> "65", 58.5 -> "58.5". */
export const kg = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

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
export function accessoryLine(e: Exercise, { rpe = true }: { rpe?: boolean } = {}) {
  const parts = [`${e.sets ?? "?"} × ${e.reps ?? "?"}`];
  if (!rpe) return parts[0];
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

/** What was actually lifted: "65 × 2 @ 7", with the planned sets: "58.5 × 5 ×3". Null until entered. */
export function actualLine(
  v: { actual_kg: number | null; actual_reps: number | null; actual_rpe: number | null },
  sets: number | null,
) {
  if (v.actual_kg === null && v.actual_reps === null) return null;
  const load = v.actual_kg !== null ? kg(Number(v.actual_kg)) : "?";
  const reps = v.actual_reps ?? "?";
  const setsPart = sets && sets > 1 ? ` ×${sets}` : "";
  const rpe = v.actual_rpe !== null ? ` @ ${kg(Number(v.actual_rpe))}` : "";
  return `${load} × ${reps}${setsPart}${rpe}`;
}

/** The sheet's exact weight, for "Sheet says 74.75." (flagged typos show the corrected value). */
export function sheetWeight(e: Exercise) {
  const n = e.flagged || e.weight_raw === null ? e.weight_kg : e.weight_raw;
  if (n === null) return null;
  return String(Math.round(Number(n) * 100) / 100);
}

/** Loadable weight to start the form with: the sheet weight to the nearest 2.5 kg. */
export function loadableKg(e: Exercise) {
  if (e.weight_kg === null) return null;
  return Math.round(Number(e.weight_kg) / 2.5) * 2.5;
}

/** "Deficit deadlift, top set" */
export function setLabel(e: Exercise) {
  return `${e.name}, ${e.role === "top" ? "top set" : "follow-up"}`;
}

/** A sheet row for the SheetTable (Day screen accessories, Lift screen Day sheet). */
export function sheetRow(e: Exercise) {
  const weight = e.weight_kg === null ? null : Number(e.weight_kg);
  return {
    id: e.id,
    name: e.name,
    notes: e.notes ? sheetText(e.notes) : null,
    kg: weight === null ? null : kg(weight),
    setsReps: `${e.sets ?? "?"} × ${e.reps ?? "?"}`,
    rpe: e.rpe !== null ? kg(Number(e.rpe)) : (e.rpe_text ?? null),
    warning:
      e.flagged && e.weight_raw !== null && weight !== null
        ? `Sheet says ${kg(Number(e.weight_raw))}. Showing ${kg(weight)}.`
        : null,
  };
}


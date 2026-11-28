// Parses Wasiq's training spreadsheet into weeks, days and exercises.
// Pure: no network or database, so it can be tested against the real file.
// Self-contained on purpose (no "@/" imports) so a plain Node script can load it.

import * as XLSX from "xlsx";

export type Lift = "squat" | "bench" | "deadlift";
export type Maxes = Record<Lift, number | null>;

export type ParsedExercise = {
  position: number;
  name: string;
  role: "top" | "followup" | "accessory";
  /** nth time this name + role appears in the day; part of the match key. */
  ordinal: number;
  /** Rounded to 1 decimal. Already divided by 10 when flagged. Null when unknown. */
  weight_kg: number | null;
  /** The sheet's cached value, unrounded. */
  weight_raw: number | null;
  /** Top sets: percent of the training max, e.g. 65. */
  percent: number | null;
  /** Follow-ups: percent off the top set, e.g. 15. */
  backoff_percent: number | null;
  rpe: number | null;
  rpe_text: string | null;
  sets: number | null;
  reps: string | null;
  notes: string | null;
  /** Weight was more than 1.5x the lift's max (a typo in the sheet). */
  flagged: boolean;
};

export type ParsedDay = { number: number; label: string | null; exercises: ParsedExercise[] };

export type ParsedWeek = {
  sheet_name: string;
  kind: "cycle" | "deload";
  block_number: number;
  week_number: number;
  maxes: Maxes;
  days: ParsedDay[];
};

export type ParseResult = { weeks: ParsedWeek[]; skipped: string[] };

/** Which block and week a tab belongs to, or null to skip it. */
export function classifyTab(
  name: string,
): Pick<ParsedWeek, "kind" | "block_number" | "week_number"> | null {
  const n = name.trim();
  let m = /^W(\d+)$/i.exec(n);
  if (m) return { kind: "cycle", block_number: 1, week_number: Number(m[1]) };
  m = /^C(\d+)\s*W(\d+)$/i.exec(n);
  if (m) return { kind: "cycle", block_number: Number(m[1]), week_number: Number(m[2]) };
  m = /^Deload\s*(\d+)$/i.exec(n);
  if (m) return { kind: "deload", block_number: Number(m[1]), week_number: 1 };
  return null; // e.g. "W4 (2)", "Notes "
}

/** Lift a main exercise trains, by name: "2ct paused squat" -> squat. */
export function liftOf(name: string): Lift | null {
  const n = name.toLowerCase();
  if (n.includes("squat")) return "squat";
  if (n.includes("dead")) return "deadlift";
  if (n.includes("bench")) return "bench";
  return null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function text(cell: XLSX.CellObject | undefined): string | null {
  if (!cell || cell.v === undefined || cell.v === null) return null;
  const s = String(cell.v).trim();
  return s === "" ? null : s;
}

function num(cell: XLSX.CellObject | undefined): number | null {
  if (!cell) return null;
  if (typeof cell.v === "number" && Number.isFinite(cell.v)) return cell.v;
  return null;
}

/** "(65/100)*J3" -> 65; "((J4)*(70/100))" -> 70. */
function percentOf(formula: string | undefined): number | null {
  if (!formula || /B\d+/i.test(formula)) return null;
  const m = /([\d.]+)\s*\/\s*100/.exec(formula);
  return m ? Number(m[1]) : null;
}

/** "(B3)-(B3*(15/100))" -> 15. */
function backoffOf(formula: string | undefined): number | null {
  if (!formula || !/B\d+/i.test(formula)) return null;
  const m = /([\d.]+)\s*\/\s*100/.exec(formula);
  return m ? Number(m[1]) : null;
}

type Row = {
  position: number;
  name: string;
  weight: XLSX.CellObject | undefined;
  rpe: XLSX.CellObject | undefined;
  sets: number | null;
  reps: string | null;
  notes: string | null;
};

function parseWeek(ws: XLSX.WorkSheet, sheetName: string, tab: NonNullable<ReturnType<typeof classifyTab>>): ParsedWeek {
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1:A1");
  const at = (r: number, c: number) => ws[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined;

  // Training maxes in the "Data entry" cells (columns I/J).
  const maxes: Maxes = { squat: null, bench: null, deadlift: null };
  for (let r = range.s.r; r <= range.e.r; r++) {
    const label = text(at(r, 8))?.toLowerCase();
    const value = num(at(r, 9));
    if (!label || !label.endsWith("max") || !value || value <= 0) continue;
    const lift = liftOf(label);
    if (lift) maxes[lift] = value;
  }

  // Split rows into day blocks.
  const days: { number: number; label: string | null; rows: Row[] }[] = [];
  for (let r = range.s.r; r <= range.e.r; r++) {
    const a = text(at(r, 0));
    if (!a) continue;
    const dayMatch = /^Day\s*(\d+)\s*(.*)$/i.exec(a);
    if (dayMatch) {
      const label = dayMatch[2].replace(/^\(|\)$/g, "").trim();
      days.push({ number: Number(dayMatch[1]), label: label || null, rows: [] });
      continue;
    }
    if (a.toLowerCase() === "exercise" || days.length === 0) continue;
    const current = days[days.length - 1];
    current.rows.push({
      position: current.rows.length,
      name: a,
      weight: at(r, 1),
      rpe: at(r, 2),
      sets: num(at(r, 3)),
      reps: text(at(r, 4)),
      notes: text(at(r, 5)),
    });
  }

  return {
    sheet_name: sheetName,
    ...tab,
    maxes,
    days: days.map((d) => ({ number: d.number, label: d.label, exercises: classifyRows(d.rows, maxes) })),
  };
}

function classifyRows(rows: Row[], maxes: Maxes): ParsedExercise[] {
  const hasWeight = (row: Row) => Boolean(row.weight?.f) || typeof row.weight?.v === "number";
  const sameName = (a?: Row, b?: Row) =>
    Boolean(a && b && a.name.toLowerCase() === b.name.toLowerCase());

  const counts = new Map<string, number>();

  return rows.map((row, i) => {
    // Main lifts have a weight, or come as a same-name pair (top set then follow-up).
    const paired =
      (sameName(row, rows[i + 1]) && row.sets === 1) ||
      (sameName(row, rows[i - 1]) && rows[i - 1].sets === 1);
    const main = hasWeight(row) || paired;
    const role: ParsedExercise["role"] = !main ? "accessory" : row.sets === 1 ? "top" : "followup";

    const key = `${row.name.toLowerCase()}|${role}`;
    const ordinal = (counts.get(key) ?? 0) + 1;
    counts.set(key, ordinal);

    const rpeNum = num(row.rpe);
    const base = {
      position: row.position,
      name: row.name,
      role,
      ordinal,
      rpe: rpeNum,
      rpe_text: rpeNum === null ? text(row.rpe) : null,
      sets: row.sets,
      reps: row.reps,
      notes: row.notes,
    };

    if (!main) {
      return { ...base, weight_kg: null, weight_raw: null, percent: null, backoff_percent: null, flagged: false };
    }

    const lift = liftOf(row.name);
    const max = lift ? maxes[lift] : null;
    const raw = typeof row.weight?.v === "number" ? row.weight.v : null;
    let percent = percentOf(row.weight?.f);
    const backoff = backoffOf(row.weight?.f);

    // No max in the tab (Cycle 1): the sheet computes 0. Keep only the percentage.
    if (raw === null || (raw === 0 && !max)) {
      return { ...base, weight_kg: null, weight_raw: raw, percent, backoff_percent: backoff, flagged: false };
    }

    const flagged = Boolean(max && raw > 1.5 * max);
    if (flagged && percent !== null) percent = percent / 10;
    return {
      ...base,
      weight_kg: round1(flagged ? raw / 10 : raw),
      weight_raw: raw,
      percent,
      backoff_percent: backoff,
      flagged,
    };
  });
}

/** Parse the whole workbook. */
export function parseWorkbook(data: ArrayBuffer | Uint8Array): ParseResult {
  const wb = XLSX.read(data, { type: "array", cellFormula: true });
  const weeks: ParsedWeek[] = [];
  const skipped: string[] = [];

  for (const name of wb.SheetNames) {
    const tab = classifyTab(name);
    if (!tab) {
      skipped.push(name);
      continue;
    }
    weeks.push(parseWeek(wb.Sheets[name], name, tab));
  }
  return { weeks, skipped };
}

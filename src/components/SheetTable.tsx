import { ClampedNote } from "./ClampedNote";

export type SheetTableRow = {
  id: number;
  name: string;
  /** Sheet note, already in display case. */
  notes: string | null;
  /** "65" or null (accessories have no weight). */
  kg: string | null;
  /** "2 × 8" */
  setsReps: string;
  /** "9", "8.5" or text from the sheet; null when none. */
  rpe: string | null;
  /** Red line under the row, e.g. "Sheet says 650. Showing 65." */
  warning?: string | null;
  /** The set being watched (Lift screen). */
  current?: boolean;
};

/** The RPE every row with an RPE shares, when there are at least two and they all match. */
export function sharedRpe(rows: { rpe: string | null }[]) {
  const rpes = rows.map((r) => r.rpe).filter((r): r is string => r !== null);
  return rpes.length > 1 && rpes.every((r) => r === rpes[0]) ? rpes[0] : null;
}

/**
 * The training sheet as a table: one rounded panel, alternating row shades, numbered
 * rows. Notes stay under the exercise name and never run under the numbers. Used for
 * the Day screen's accessories and the Lift screen's Day sheet, so both look the same.
 *
 * `on="page"` sits on the dark page (lighter panel); `on="sheet"` sits on the grey
 * slide-up sheet (darker panel). When every RPE is the same, pass `hideRpe` and say
 * it once above the table instead.
 */
export function SheetTable({
  rows,
  on = "page",
  hideRpe = false,
}: {
  rows: SheetTableRow[];
  on?: "page" | "sheet";
  hideRpe?: boolean;
}) {
  const showKg = rows.some((r) => r.kg !== null);
  const showRpe = !hideRpe && rows.some((r) => r.rpe !== null);
  const cols = [
    "1.25rem",
    "minmax(0,1fr)",
    showKg ? "3rem" : null,
    "auto",
    showRpe ? "2rem" : null,
  ]
    .filter(Boolean)
    .join(" ");
  const grid = "grid items-baseline gap-x-3 sm:gap-x-6";
  const panel = on === "page" ? "bg-surface" : "bg-iron";

  return (
    <div>
      <div className={`${grid} text-muted px-4 pb-2 text-[14px]`} style={{ gridTemplateColumns: cols }}>
        <span aria-hidden="true" />
        <span>Exercise</span>
        {showKg && <span className="text-right">kg</span>}
        <span className="text-right">Sets × reps</span>
        {showRpe && <span className="text-right">RPE</span>}
      </div>
      <ol className={`${panel} border-line overflow-hidden rounded-2xl border`}>
        {rows.map((r, i) => (
          <li
            key={r.id}
            aria-current={r.current ? "true" : undefined}
            className={`${grid} even:bg-line/45 px-4 py-3.5 ${r.current ? "shadow-[inset_3px_0_0_var(--color-chalk)]" : ""}`}
            style={{ gridTemplateColumns: cols }}
          >
            <span className="font-display text-muted text-[18px] font-bold tabular-nums">{i + 1}</span>
            <div className="min-w-0">
              <p className="text-[17px] leading-snug">
                {r.name}
                {r.current && <span className="text-muted ml-2 text-[14px]">this video</span>}
              </p>
              {r.notes && <ClampedNote text={r.notes} className="mt-0.5" />}
              {r.warning && <p className="text-red mt-1 text-[15px] leading-snug">{r.warning}</p>}
            </div>
            {showKg && <span className="font-display text-right text-[20px] font-bold">{r.kg ?? ""}</span>}
            <span className="font-display text-right text-[20px] font-bold whitespace-nowrap">{r.setsReps}</span>
            {showRpe && <span className="font-display text-muted text-right text-[20px] font-bold">{r.rpe ?? ""}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

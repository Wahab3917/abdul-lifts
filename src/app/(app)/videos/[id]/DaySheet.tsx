"use client";

import { useEffect, useRef, useState } from "react";

export type SheetRow = {
  id: number;
  name: string;
  kg: number | null;
  /** The sheet's typo value when the weight was flagged (650 for 65). */
  sheetKg: number | null;
  setsReps: string;
  rpe: string | null;
  notes: string | null;
  /** The set this video is of. */
  current: boolean;
};

const kg = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** "Day 1 sheet": slides up over the lower half while the video keeps playing above. */
export function DaySheet({ title, subtitle, rows }: { title: string; subtitle: string; rows: SheetRow[] }) {
  const [open, setOpen] = useState(false);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="border-line text-chalk hover:border-muted mt-6 flex min-h-[52px] w-full items-center justify-center rounded-xl border text-[17px] font-semibold active:scale-[0.98]"
      >
        Day sheet
      </button>

      <section
        aria-label={title}
        aria-hidden={!open}
        inert={!open}
        style={{ transform: open ? `translateY(${offset}px)` : "translateY(100%)" }}
        className={`bg-surface border-line pb-safe fixed inset-x-0 bottom-0 z-30 flex h-[52vh] flex-col rounded-t-3xl border-t ${
          dragging ? "" : "transition-transform duration-300 ease-out"
        }`}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none justify-center pt-3 pb-2"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { y: e.clientY, dy: 0 };
            setDragging(true);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            drag.current.dy = Math.max(0, e.clientY - drag.current.y);
            setOffset(drag.current.dy);
          }}
          onPointerUp={() => {
            if (drag.current && drag.current.dy > 80) setOpen(false);
            drag.current = null;
            setDragging(false);
            setOffset(0);
          }}
        >
          <span className="bg-line h-1.5 w-12 rounded-full" />
        </div>

        <div className="mx-auto flex w-full max-w-2xl shrink-0 items-start justify-between px-5">
          <div>
            <h2 className="text-[22px] font-semibold">{title}</h2>
            <p className="text-muted text-[15px]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close the sheet"
            className="text-soft hover:text-chalk -mr-2 flex size-11 items-center justify-center active:opacity-70"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="mx-auto mt-3 w-full max-w-2xl flex-1 overflow-y-auto overscroll-contain px-5">
          <div className="text-muted border-line grid grid-cols-[1fr_3.5rem_4.5rem_2rem] gap-2 border-b pb-2 text-[14px]">
            <span>Exercise</span>
            <span className="text-right">kg</span>
            <span className="text-right">Sets×reps</span>
            <span className="text-right">RPE</span>
          </div>
          {rows.map((r) => (
            <div
              key={r.id}
              aria-current={r.current ? "true" : undefined}
              className={`border-line -mx-5 border-b px-5 py-3 ${r.current ? "bg-line/60" : ""}`}
            >
              <div className="grid grid-cols-[1fr_3.5rem_4.5rem_2rem] items-baseline gap-2">
                <span className="text-[17px] font-semibold">{r.name}</span>
                <span className="font-display text-right text-[20px] font-bold">{r.kg !== null ? kg(r.kg) : ""}</span>
                <span className="font-display text-right text-[20px] font-bold">{r.setsReps}</span>
                <span className="text-muted text-right text-[15px]">{r.rpe ?? ""}</span>
              </div>
              {r.notes && <p className="text-muted mt-1 text-[15px] leading-snug">{r.notes}</p>}
              {r.sheetKg !== null && r.kg !== null && (
                <p className="text-red mt-1 text-[15px]">
                  Sheet says {kg(r.sheetKg)}. Showing {kg(r.kg)}.
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

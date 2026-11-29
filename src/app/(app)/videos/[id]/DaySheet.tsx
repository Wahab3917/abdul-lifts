"use client";

import { SheetTable, type SheetTableRow } from "@/components/SheetTable";
import { useEffect, useRef, useState } from "react";

/** "Day 1 sheet": slides up over the lower half while the video keeps playing above. */
export function DaySheet({
  title,
  subtitle,
  rows,
  hideRpe,
}: {
  title: string;
  subtitle: string;
  rows: SheetTableRow[];
  /** Every RPE is the same and the subtitle says so. */
  hideRpe: boolean;
}) {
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

        <div className="mx-auto mt-4 w-full max-w-2xl flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
          <SheetTable rows={rows} on="sheet" hideRpe={hideRpe} />
        </div>
      </section>
    </>
  );
}

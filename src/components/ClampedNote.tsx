"use client";

import { useEffect, useRef, useState } from "react";

/** A sheet note cut to two lines, with "more" / "less" only when it's actually longer. */
export function ClampedNote({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Re-check when the width changes (rotation, desktop resize).
    const ro = new ResizeObserver(() => {
      if (!el.classList.contains("line-clamp-2")) return;
      setLong(el.scrollHeight > el.clientHeight + 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className={className}>
      <p ref={ref} className={`text-muted text-[15px] leading-snug ${open ? "" : "line-clamp-2"}`}>
        {text}
      </p>
      {(long || open) && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="text-soft hover:text-chalk -my-2 min-h-11 text-[15px] underline underline-offset-4 active:opacity-70"
        >
          {open ? "Less" : "More"}
        </button>
      )}
    </div>
  );
}

import type { MaxTotal } from "@/lib/peaks";
import { kgText } from "@/lib/peaks";

/**
 * Training max total per cycle as bars: past cycles in steel grey, the current one in
 * red (the screen's one red thing), the next block as a dashed outline. Bar heights
 * start from 60% of the biggest total so the differences are visible.
 */
export function MaxChart({ bars }: { bars: MaxTotal[] }) {
  if (bars.length === 0) return null;
  const top = Math.max(...bars.map((b) => b.total));
  const floor = top * 0.6;
  const height = (t: number) => `${Math.max(12, ((t - floor) / (top - floor || 1)) * 100)}%`;

  return (
    <section className="mt-10">
      <h2 className="text-[19px] font-semibold">Training max total</h2>
      <div
        className="mt-6 grid items-end gap-4"
        style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
        role="img"
        aria-label={bars.map((b) => `${b.label} ${kgText(b.total)} kg`).join(", ")}
      >
        {bars.map((b) => (
          <div key={b.label} className="flex h-56 flex-col justify-end">
            <p className="font-display text-[26px] leading-none font-bold">{kgText(b.total)}</p>
            <div
              className={`mt-2 w-full ${
                b.kind === "current" ? "bg-red" : b.kind === "next" ? "border-muted border-2 border-dashed" : "bg-line"
              }`}
              style={{ height: height(b.total) }}
            />
          </div>
        ))}
      </div>
      <div className="border-line mt-0 grid gap-4 border-t pt-3" style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}>
        {bars.map((b) => (
          <div key={b.label}>
            <p className="text-[17px]">{b.label}</p>
            <p className="text-muted text-[14px]">
              {kgText(b.squat)} / {kgText(b.bench)} / {kgText(b.deadlift)}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

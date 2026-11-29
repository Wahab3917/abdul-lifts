"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { WeekTab } from "@/lib/training";


type Cycle = { number: number; name: string; firstSheet: string | undefined };

type Props = {
  sheet: string;
  cycleNumber: number;
  tabs: WeekTab[];
  cycles: Cycle[];
  /** "/training" for Abdul, "/coach/program" for the coach. */
  base?: string;
  /** Shown at the right of the title (the Sync button). */
  action?: React.ReactNode;
  /** Everything under the tabs: warnings, days, buttons. Replaced by a skeleton while switching. */
  children: React.ReactNode;
};

/**
 * Title, week tabs and cycle links. Switching moves the underline and title at once
 * and shows a skeleton of the days until the new week arrives (the page is dynamic,
 * so without this the old week just sits there while it loads).
 */
export function WeekSwitcher({ sheet, cycleNumber, tabs, cycles, base = "/training", action, children }: Props) {
  const sheetHref = (s: string) => `${base}/${encodeURIComponent(s)}`;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState<string | null>(null);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, to: string) => {
    // Let new-tab and other modified clicks behave like normal links.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (to === sheet) return;
    setTarget(to);
    startTransition(() => router.push(sheetHref(to)));
  };

  const loading = pending && target !== null;
  const shown = loading ? target : sheet;
  const targetTab = tabs.find((t) => t.sheet_name === shown);
  // While switching cycles the target isn't in these tabs; keep the current title.
  const tab = targetTab ?? tabs.find((t) => t.sheet_name === sheet);
  const isDeload = tab?.label === "DL";
  const title = tab ? (isDeload ? "Deload" : `Week ${tab.label.slice(1)}`) : null;
  const pendingCycle = loading && !targetTab ? cycles.find((c) => c.firstSheet === target)?.number : null;

  return (
    <>
      <div className="mt-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-muted text-[17px]">
            {isDeload ? `After Cycle ${cycleNumber}` : `Cycle ${cycleNumber}`}
            {tab?.is_current && ", this week"}
          </p>
          <h1 className="font-display text-[64px] leading-[0.95] font-extrabold uppercase">{title}</h1>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      <nav aria-label="Weeks" className="border-line mt-6 flex gap-5 overflow-x-auto border-b">
        {tabs.map((t) => {
          const selected = t.sheet_name === shown;
          return (
            <Link
              key={t.sheet_name}
              href={sheetHref(t.sheet_name)}
              onClick={(e) => go(e, t.sheet_name)}
              aria-current={selected ? "page" : undefined}
              className={`font-display -mb-px flex min-h-11 shrink-0 items-center border-b-2 text-[22px] font-bold active:opacity-70 ${
                selected
                  ? t.is_current
                    ? "border-red text-red"
                    : "border-chalk text-chalk"
                  : t.is_current
                    ? "text-red/70 hover:text-red border-transparent"
                    : "text-muted hover:text-soft border-transparent"
              }`}
              aria-label={t.is_current ? `${t.label}, this week` : undefined}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {loading ? <WeekSkeleton /> : children}

      {cycles.length > 1 && (
        <nav aria-label="Cycles" className="mt-6 flex flex-wrap gap-x-6">
          {cycles.map((c) => {
            if (!c.firstSheet) return null;
            const first = c.firstSheet;
            const active = pendingCycle != null ? c.number === pendingCycle : c.number === cycleNumber;
            return (
              <Link
                key={c.number}
                href={sheetHref(first)}
                onClick={(e) => (c.number === cycleNumber ? undefined : go(e, first))}
                className={`flex min-h-11 items-center text-[15px] active:opacity-70 ${
                  active ? "text-chalk font-semibold" : "text-muted hover:text-soft"
                }`}
              >
                {c.name}
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

/** Three days shaped like DaySummary: name and status, two lift rows, accessories line. */
export function WeekSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading week" role="status">
      {[0, 1, 2].map((d) => (
        <div key={d} className="border-line flex flex-col gap-3.5 border-b py-6">
          <div className="flex min-h-11 items-center justify-between">
            <span className="skeleton h-6 w-20" />
            <span className="skeleton h-4 w-24" />
          </div>
          {[0, 1].map((r) => (
            <div key={r} className="grid grid-cols-[44%_1fr_1fr] items-center gap-3">
              <span className="skeleton h-4 w-4/5" />
              <span className="skeleton h-5 w-3/4" />
              <span className="skeleton h-5 w-4/5" />
            </div>
          ))}
          <span className="skeleton mt-1 h-3.5 w-3/4" />
        </div>
      ))}
    </div>
  );
}

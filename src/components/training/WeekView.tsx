import Link from "next/link";
import { notFound } from "next/navigation";
import { coachDayStatus } from "@/components/coach/WeekColumn";
import { PageContainer } from "@/components/PageContainer";
import { SheetWarning } from "@/components/SheetWarning";
import { HeaderSyncButton } from "@/app/(app)/training/SyncButton";
import { makeCurrent } from "@/app/(app)/training/[sheet]/actions";
import { SubmitButton } from "@/app/(app)/training/[sheet]/SubmitButton";
import { WeekSwitcher } from "@/app/(app)/training/[sheet]/WeekSwitcher";
import { dayStatus } from "@/lib/home-data";
import { accessories, mainLifts, setLine } from "@/lib/sets";
import { timeAgo } from "@/lib/time";
import {
  flagWarnings,
  getCycles,
  getLastSync,
  getWeek,
  getWeekTabs,
  type DayData,
} from "@/lib/training";

/**
 * A training week: title, week tabs, sheet warnings and each day's summary. Abdul's
 * Training screen and the coach's read-only Program both use it.
 */
export async function WeekView({ sheet, base, coach = false }: { sheet: string; base: string; coach?: boolean }) {
  const week = await getWeek(sheet);
  if (!week) notFound();


  const [tabs, cycles, last] = await Promise.all([
    getWeekTabs(week.block),
    getCycles(),
    getLastSync(),
  ]);
  const warnings = flagWarnings(week);
  const lastSynced = last?.finished_at
    ? last.ok
      ? `Synced ${timeAgo(last.finished_at)}`
      : `Last sync failed ${timeAgo(last.finished_at)}`
    : null;

  return (
    <PageContainer>
      <WeekSwitcher
        sheet={week.sheet_name}
        cycleNumber={week.block.number}
        tabs={tabs}
        cycles={cycles}
        base={base}
        action={coach ? undefined : <HeaderSyncButton lastSynced={lastSynced} />}
      >
        {warnings.length > 0 && (
          <SheetWarning className="mt-6">
            {warnings.map((w) => (
              <span key={w.where}>
                The sheet has {w.where} at {w.raw} kg. Showing {w.shown}{coach ? "." : " until your coach fixes it."}{" "}
              </span>
            ))}
          </SheetWarning>
        )}

        {week.days.map((day) => (
          <DaySummary key={day.id} day={day} href={`${base}/${encodeURIComponent(week.sheet_name)}/day/${day.number}`} coach={coach} />
        ))}
        {week.days.length === 0 && (
          <p className="text-muted mt-8 text-[15px]">Nothing in this tab yet.{coach ? "" : " Try syncing."}</p>
        )}

        {!coach && !week.is_current && (
          <form action={makeCurrent.bind(null, week.sheet_name)} className="mt-8">
            <SubmitButton pendingText="Making current…">Make this week current</SubmitButton>
          </form>
        )}
      </WeekSwitcher>
    </PageContainer>
  );
}

function DaySummary({ day, href, coach }: { day: DayData; href: string; coach: boolean }) {
  const lifts = mainLifts(day.exercises);
  const extras = accessories(day.exercises);
  const mains = day.exercises.filter((e) => e.role !== "accessory");
  const status = coach
    ? coachDayStatus(day.exercises)
    : dayStatus({
        number: day.number,
        lifts: null,
        total: mains.length,
        filmed: mains.filter((e) => e.videoCount > 0).length,
        reviewed: mains.filter((e) => (e.video?.reviews ?? []).length > 0).length,
      });

  return (
    <section className="border-line border-b py-3">
      {/* The whole block is tappable: the header link stretches over it. */}
      <div className="hover:bg-surface relative -mx-3 rounded-xl px-3 py-3 transition-[background-color,transform] active:scale-[0.99]">
      <Link
        href={href}
        className="flex min-h-11 items-center justify-between gap-4 rounded-xl after:absolute after:inset-0 after:rounded-xl"
      >
        <h2 className="text-[22px] font-semibold">
          Day {day.number}
          {day.label && <span className="text-muted ml-2 text-[15px] font-normal">{day.label}</span>}
        </h2>
        <span className="text-muted flex items-center gap-1 text-[15px]">
          {status}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </span>
      </Link>

      {lifts.length > 0 && (
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-muted text-[15px]">
              <th className="w-[44%] font-normal">
                <span className="sr-only">Lift</span>
              </th>
              <th className="pb-1 font-normal">Top set</th>
              <th className="pb-1 font-normal">Follow-up</th>
            </tr>
          </thead>
          <tbody>
            {lifts.map((l, i) => (
              <tr key={i}>
                <th scope="row" className="py-1.5 pr-2 text-[17px] font-normal">
                  {(l.top ?? l.followup)!.name}
                </th>
                <td className="font-display py-1.5 text-[22px] font-bold whitespace-nowrap">
                  {l.top ? setLine(l.top) : ""}
                </td>
                <td className="font-display py-1.5 text-[22px] font-bold whitespace-nowrap">
                  {l.followup ? setLine(l.followup) : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {extras.length > 0 && (
        <p className="text-muted mt-3 text-[15px] leading-snug">
          {extras.length} {extras.length === 1 ? "accessory" : "accessories"}:{" "}
          {extras.map((e) => e.name.toLowerCase()).join(", ")}
        </p>
      )}
      </div>
    </section>
  );
}

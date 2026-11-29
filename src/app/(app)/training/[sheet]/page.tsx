import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/PageContainer";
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
import { SyncButton } from "../SyncButton";
import { makeCurrent } from "./actions";
import { SubmitButton } from "./SubmitButton";
import { WeekSwitcher } from "./WeekSwitcher";

const sheetHref = (sheet: string) => `/training/${encodeURIComponent(sheet)}`;

export default async function WeekPage({ params }: { params: Promise<{ sheet: string }> }) {
  const sheet = decodeURIComponent((await params).sheet);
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
      >
        {warnings.length > 0 && (
          <div role="alert" className="mt-6 flex gap-3">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
              className="text-red mt-0.5 shrink-0"
              aria-hidden="true"
            >
              <path d="M12 3 2 20h20L12 3z" />
              <path d="M12 10v4M12 17v.5" strokeLinecap="round" />
            </svg>
            <p className="text-[16px] leading-snug">
              {warnings.map((w) => (
                <span key={w.where}>
                  The sheet has {w.where} at {w.raw} kg. Showing {w.shown} until your coach fixes it.{" "}
                </span>
              ))}
            </p>
          </div>
        )}

        {week.days.map((day) => (
          <DaySummary key={day.id} day={day} sheet={week.sheet_name} />
        ))}
        {week.days.length === 0 && (
          <p className="text-muted mt-8 text-[15px]">Nothing in this tab yet. Try syncing.</p>
        )}

        <div className="mt-10 space-y-6">
          {!week.is_current && (
            <form action={makeCurrent.bind(null, week.sheet_name)}>
              <SubmitButton pendingText="Making current…">Make this week current</SubmitButton>
            </form>
          )}
          <SyncButton lastSynced={lastSynced} />
        </div>
      </WeekSwitcher>
    </PageContainer>
  );
}

function DaySummary({ day, sheet }: { day: DayData; sheet: string }) {
  const lifts = mainLifts(day.exercises);
  const extras = accessories(day.exercises);
  const mains = day.exercises.filter((e) => e.role !== "accessory");
  const status = dayStatus({
    number: day.number,
    lifts: null,
    total: mains.length,
    filmed: mains.filter((e) => e.videoCount > 0).length,
    reviewed: 0,
  });

  return (
    <section className="border-line border-b py-6">
      <Link
        href={`${sheetHref(sheet)}/day/${day.number}`}
        className="hover:bg-surface -mx-3 flex min-h-11 items-baseline justify-between gap-4 rounded-xl px-3 py-1 active:scale-[0.99]"
      >
        <h2 className="text-[22px] font-semibold">
          Day {day.number}
          {day.label && <span className="text-muted ml-2 text-[15px] font-normal">{day.label}</span>}
        </h2>
        <span className="text-muted text-[15px]">{status}</span>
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
    </section>
  );
}

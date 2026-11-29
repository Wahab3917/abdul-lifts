import Link from "next/link";
import { dayStatus, upcomingLabel, type CurrentWeek } from "@/lib/home-data";

/**
 * "Week 2 of 6" with the progress bar, then this week's days. With `sheet` (signed-in
 * lifter only) each day opens its Day screen; the public home shows them as plain rows.
 */
export function WeekSection({
  week,
  title,
  sheet,
  base = "/training",
}: {
  week: CurrentWeek;
  title: string;
  sheet?: string;
  /** "/training" for Abdul, "/coach/program" for the coach. */
  base?: string;
}) {
  const label = upcomingLabel(week);
  const deloadNext = week.upcoming[0]?.kind === "deload";
  const segments = week.weeks_in_block + (deloadNext ? 1 : 0);

  return (
    <>
      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[17px] font-semibold">
            Week {week.number} of {week.weeks_in_block}
          </h2>
          {label && <p className="text-muted text-[14px]">{label}</p>}
        </div>
        <ol
          className="mt-3 flex gap-1.5"
          aria-label={`Week ${week.number} of ${week.weeks_in_block}`}
        >
          {Array.from({ length: segments }, (_, i) => {
            const n = i + 1;
            const isDeload = deloadNext && n === segments;
            const tone =
              n < week.position_in_block
                ? "bg-muted"
                : n === week.position_in_block
                  ? "bg-red"
                  : "bg-line";
            return (
              <li
                key={n}
                className={`h-1 ${isDeload ? "flex-[0.55]" : "flex-1"} ${tone}`}
                aria-current={n === week.position_in_block ? "step" : undefined}
              />
            );
          })}
        </ol>
      </section>

      {week.days.length > 0 && (
        <section className="mt-8">
          <h2 className="text-[17px] font-semibold">{title}</h2>
          <ul className="mt-2">
            {week.days.map((day, i) => {
              const status = dayStatus(day);
              const dim = !!sheet && status === "Not started";
              const row = (
                <>
                  <span
                    className={`font-display w-8 text-[22px] leading-none font-bold ${
                      dim ? "text-muted" : ""
                    }`}
                  >
                    D{day.number}
                  </span>
                  <span className={`flex-1 text-[15px] ${dim ? "text-muted" : ""}`}>
                    {day.lifts ?? "Rest"}
                  </span>
                  {/* Status is for Abdul only; the public page just lists the days. */}
                  {sheet && <span className="text-muted text-right text-[14px]">{status}</span>}
                  {sheet && (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted -ml-3 shrink-0" aria-hidden="true">
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                  )}
                </>
              );
              const line = i < week.days.length - 1 ? "border-line border-b" : "";
              return (
                <li key={day.number} className={line}>
                  {sheet ? (
                    <Link
                      href={`${base}/${encodeURIComponent(sheet)}/day/${day.number}`}
                      className="hover:bg-surface -mx-3 flex min-h-14 items-center gap-5 rounded-xl px-3 py-3 transition-colors active:scale-[0.99]"
                    >
                      {row}
                    </Link>
                  ) : (
                    <div className="flex min-h-14 items-center gap-5 py-3">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

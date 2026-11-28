import { dayStatus, upcomingLabel, type CurrentWeek } from "@/lib/home-data";

/** "Week 2 of 6" with the progress bar, then this week's days. */
export function WeekSection({ week, title }: { week: CurrentWeek; title: string }) {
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
              const dim = status === "Not started";
              return (
                <li
                  key={day.number}
                  className={`flex min-h-14 items-center gap-5 py-3 ${
                    i < week.days.length - 1 ? "border-line border-b" : ""
                  }`}
                >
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
                  <span className="text-muted text-right text-[14px]">{status}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

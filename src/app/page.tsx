import Link from "next/link";
import { LifterIllustration } from "@/components/LifterIllustration";
import { PageContainer } from "@/components/PageContainer";
import { Wordmark } from "@/components/Wordmark";
import { dayStatusText, publicStats as s, ratio, total } from "@/lib/public-stats";

export default function PublicHome() {
  const totalKg = total(s.bests);

  return (
    <PageContainer wide className="pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between">
        <h1>
          <Wordmark />
        </h1>
        <Link
          href="/sign-in"
          className="-mr-2 flex min-h-11 items-center px-2 text-[16px] font-medium"
        >
          Sign in
        </Link>
      </header>

      <div className="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16">
        <LifterIllustration className="mt-8 lg:sticky lg:top-8" />

        <div>
          {/* Best lifts */}
          <section className="mt-10 lg:mt-8">
            <h2 className="text-muted text-[15px]">Best lifts, {s.peakName}</h2>
            <div className="mt-2 flex items-end justify-between gap-4">
              <p className="flex items-baseline gap-3">
                <span className="font-display text-[88px] leading-[0.85] font-extrabold">
                  {totalKg}
                </span>
                <span className="text-muted text-[15px]">kg total</span>
              </p>
              <p className="text-right">
                <span className="font-display block text-[28px] leading-none font-extrabold">
                  {ratio(totalKg, s.bodyweightKg, 1)}×
                </span>
                <span className="text-muted text-[13px]">bodyweight</span>
              </p>
            </div>
          </section>

          <ul className="border-line mt-6 grid grid-cols-3 border-y">
            {s.bests.map((b, i) => (
              <li
                key={b.lift}
                className={`py-4 ${i > 0 ? "border-line border-l pl-4" : ""}`}
              >
                <p className="text-soft text-[15px]">{b.lift}</p>
                <p className="font-display mt-1 text-[30px] leading-none font-bold">
                  {b.kg}
                </p>
                <p className="text-muted mt-1.5 text-[13px]">
                  {ratio(b.kg, s.bodyweightKg, 2)}× BW
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-4 grid grid-cols-[1fr_1.2fr_1fr] gap-x-4">
            <div>
              <dt className="text-muted text-[13px]">Bodyweight</dt>
              <dd className="mt-0.5 text-[16px] font-semibold">{s.bodyweightKg} kg</dd>
            </div>
            <div>
              <dt className="text-muted text-[13px]">Height</dt>
              <dd className="mt-0.5 text-[16px] font-semibold">
                {s.heightImperial} ({s.heightCm} cm)
              </dd>
            </div>
            <div>
              <dt className="text-muted text-[13px]">DOTS</dt>
              <dd className="mt-0.5 text-[16px] font-semibold">{s.dots.toFixed(1)}</dd>
            </div>
          </dl>

          {/* Where we are in the block */}
          <section className="mt-8">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[17px] font-semibold">
                Week {s.week.number} of {s.week.of}
              </h2>
              <p className="text-muted text-[14px]">{s.week.nextLabel}</p>
            </div>
            <ol className="mt-3 flex gap-1.5" aria-label={`Week ${s.week.number} of ${s.week.of}`}>
              {Array.from({ length: s.week.segments }, (_, i) => {
                const n = i + 1;
                const isDeload = n === s.week.segments;
                const tone =
                  n < s.week.number ? "bg-muted" : n === s.week.number ? "bg-red" : "bg-line";
                return (
                  <li
                    key={n}
                    className={`h-1 ${isDeload ? "flex-[0.55]" : "flex-1"} ${tone}`}
                    aria-current={n === s.week.number ? "step" : undefined}
                  />
                );
              })}
            </ol>
          </section>

          {/* This week's training */}
          <section className="mt-8">
            <h2 className="text-[17px] font-semibold">Training this week</h2>
            <ul className="mt-2">
              {s.days.map((day, i) => {
                const dim = day.status === "not-started";
                return (
                  <li
                    key={day.label}
                    className={`flex min-h-14 items-center gap-5 py-3 ${
                      i < s.days.length - 1 ? "border-line border-b" : ""
                    }`}
                  >
                    <span
                      className={`font-display w-8 text-[22px] leading-none font-bold ${
                        dim ? "text-muted" : ""
                      }`}
                    >
                      {day.label}
                    </span>
                    <span className={`flex-1 text-[15px] ${dim ? "text-muted" : ""}`}>
                      {day.lifts}
                    </span>
                    <span className="text-muted text-right text-[14px]">
                      {dayStatusText(day)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      </div>
    </PageContainer>
  );
}

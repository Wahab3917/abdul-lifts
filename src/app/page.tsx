import Link from "next/link";
import { LifterIllustration } from "@/components/LifterIllustration";
import { PageContainer } from "@/components/PageContainer";
import { Preloader } from "@/components/Preloader";
import { WeekSection } from "@/components/WeekSection";
import { Wordmark } from "@/components/Wordmark";
import { dots } from "@/lib/dots";
import { getPublicHome, kg } from "@/lib/home-data";

const ratio = (n: number, bw: number, digits: number) => (n / bw).toFixed(digits);

function feetInches(cm: number) {
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
}

export default async function PublicHome() {
  const home = await getPublicHome();
  const peak = home?.peak ?? null;
  const bw = peak?.bodyweight_kg ?? null;
  const bests = peak
    ? [
        { lift: "Squat", kg: peak.squat },
        { lift: "Bench", kg: peak.bench },
        { lift: "Deadlift", kg: peak.deadlift },
      ]
    : [];
  const totalKg = bests.reduce((sum, b) => sum + b.kg, 0);

  return (
    <PageContainer wide className="pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <Preloader />
      <header className="flex items-center justify-between">
        <h1>
          <Wordmark />
        </h1>
        <Link
          href="/login"
          className="hover:text-soft -mr-2 flex min-h-11 items-center px-2 text-[16px] font-medium active:opacity-70"
        >
          Log in
        </Link>
      </header>

      <div className="lg:mt-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-16">
        <LifterIllustration className="mt-8 lg:sticky lg:top-8" deadliftKg={peak?.deadlift} />

        <div>
          {peak ? (
            <>
              <section className="mt-10 lg:mt-8">
                <h2 className="text-muted text-[15px]">Best lifts, {peak.name}</h2>
                <div className="mt-2 flex items-end justify-between gap-4">
                  <p className="flex items-baseline gap-3">
                    <span className="font-display text-[88px] leading-[0.85] font-extrabold">
                      {kg(totalKg)}
                    </span>
                    <span className="text-muted text-[15px]">kg total</span>
                  </p>
                  {bw && (
                    <p className="text-right">
                      <span className="font-display block text-[28px] leading-none font-extrabold">
                        {ratio(totalKg, bw, 1)}×
                      </span>
                      <span className="text-muted text-[13px]">bodyweight</span>
                    </p>
                  )}
                </div>
              </section>

              <ul className="border-line mt-6 grid grid-cols-3 border-y">
                {bests.map((b, i) => (
                  <li
                    key={b.lift}
                    className={`py-4 ${i > 0 ? "border-line border-l pl-4" : ""}`}
                  >
                    <p className="text-soft text-[15px]">{b.lift}</p>
                    <p className="font-display mt-1 text-[30px] leading-none font-bold">
                      {kg(b.kg)}
                    </p>
                    {bw && (
                      <p className="text-muted mt-1.5 text-[13px]">{ratio(b.kg, bw, 2)}× BW</p>
                    )}
                  </li>
                ))}
              </ul>

              <dl className="mt-4 grid grid-cols-[1fr_1.2fr_1fr] gap-x-4">
                {bw && (
                  <div>
                    <dt className="text-muted text-[13px]">Bodyweight</dt>
                    <dd className="mt-0.5 text-[16px] font-semibold">{kg(bw)} kg</dd>
                  </div>
                )}
                {home?.height_cm && (
                  <div>
                    <dt className="text-muted text-[13px]">Height</dt>
                    <dd className="mt-0.5 text-[16px] font-semibold">
                      {feetInches(home.height_cm)} ({kg(home.height_cm)} cm)
                    </dd>
                  </div>
                )}
                {bw && (
                  <div>
                    <dt className="text-muted text-[13px]">DOTS</dt>
                    <dd className="mt-0.5 text-[16px] font-semibold">
                      {dots(totalKg, bw).toFixed(1)}
                    </dd>
                  </div>
                )}
              </dl>
            </>
          ) : (
            <p className="text-muted mt-10 text-[15px]">No meet results yet.</p>
          )}

          {home?.week && <WeekSection week={home.week} title="Training this week" />}
        </div>
      </div>
    </PageContainer>
  );
}

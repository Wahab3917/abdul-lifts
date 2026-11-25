// Static data for the public home page. Replaced by Supabase in a later phase.

export type DayStatus = "reviewed" | "filming" | "not-started";

export const publicStats = {
  peakName: "Peak 1",
  bests: [
    { lift: "Squat", kg: 85 },
    { lift: "Bench", kg: 80 },
    { lift: "Deadlift", kg: 100 },
  ],
  bodyweightKg: 53,
  heightCm: 165,
  heightImperial: "5′5″",
  dots: 249.3,
  week: {
    number: 2,
    of: 6,
    // W1–W6 plus the deload.
    segments: 7,
    nextLabel: "Peak 2 after the deload",
  },
  days: [
    { label: "D1", lifts: "Squat, paused bench", status: "reviewed" },
    { label: "D2", lifts: "Deficit deadlift, bench", status: "filming", filmed: 2, total: 4 },
    { label: "D3", lifts: "Paused squat, Larsen bench", status: "not-started" },
  ] as { label: string; lifts: string; status: DayStatus; filmed?: number; total?: number }[],
};

export function total(bests: { kg: number }[]) {
  return bests.reduce((sum, b) => sum + b.kg, 0);
}

/** Multiple of bodyweight, e.g. ratio(85, 53, 2) → "1.60". */
export function ratio(kg: number, bodyweightKg: number, digits: number) {
  return (kg / bodyweightKg).toFixed(digits);
}

export function dayStatusText(day: (typeof publicStats.days)[number]) {
  switch (day.status) {
    case "reviewed":
      return "Reviewed";
    case "filming":
      return `${day.filmed} of ${day.total} filmed`;
    case "not-started":
      return "Not started";
  }
}

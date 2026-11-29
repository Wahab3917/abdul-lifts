import { Suspense } from "react";
import { CoachNav } from "@/components/coach/CoachNav";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Only the coach gets past this; the lifter goes to /home, logged-out users to /login. */
async function CoachOnly({ children }: { children: React.ReactNode }) {
  await requireCoach();
  return children;
}

/** "100, 87.5, 115" for the desktop top bar. */
async function Nav() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("weeks")
    .select("max_squat, max_bench, max_deadlift")
    .eq("is_current", true)
    .maybeSingle();
  const fmt = (n: number | null) => (n === null ? null : String(Number(n)));
  const parts = data ? [fmt(data.max_squat), fmt(data.max_bench), fmt(data.max_deadlift)] : [];
  return <CoachNav maxes={parts.length === 3 && parts.every(Boolean) ? parts.join(", ") : null} />;
}

// Coach screens: review queue, review a lift, the programme (read-only), peaks.
export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense>
        <Nav />
      </Suspense>
      <main className="pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-12">
        <Suspense>
          <CoachOnly>{children}</CoachOnly>
        </Suspense>
      </main>
    </>
  );
}

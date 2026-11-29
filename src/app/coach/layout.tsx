import { Suspense } from "react";
import { CoachNav } from "@/components/coach/CoachNav";
import { requireCoach } from "@/lib/auth";

/** Only the coach gets past this; the lifter goes to /home, logged-out users to /login. */
async function CoachOnly({ children }: { children: React.ReactNode }) {
  await requireCoach();
  return children;
}

// Coach screens: review queue, review a lift, the programme (read-only), peaks, settings.
export default function CoachLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <Suspense>
          <CoachOnly>{children}</CoachOnly>
        </Suspense>
      </main>
      {/* usePathname can suspend on dynamic routes when cacheComponents is on. */}
      <Suspense>
        <CoachNav />
      </Suspense>
    </>
  );
}

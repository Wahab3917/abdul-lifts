import { Suspense } from "react";
import { BottomNav, BottomNavView } from "@/components/BottomNav";

// Shell for signed-in screens. Auth gating arrives with Supabase in a later phase.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="pb-[calc(6rem+env(safe-area-inset-bottom))]">{children}</main>
      {/* usePathname can suspend on dynamic routes when cacheComponents is on. */}
      <Suspense fallback={<BottomNavView activeHref={null} />}>
        <BottomNav />
      </Suspense>
    </>
  );
}

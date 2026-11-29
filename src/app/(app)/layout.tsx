import { Suspense } from "react";
import { BottomNav, BottomNavView } from "@/components/BottomNav";
import { UploadProvider } from "@/components/uploads/UploadProvider";
import { requireLifter } from "@/lib/auth";

/** Only the lifter gets past this; coaches go to /queue, logged-out users to /login. */
async function LifterOnly({ children }: { children: React.ReactNode }) {
  await requireLifter();
  return children;
}

// Lifter screens. The session read sits inside Suspense so the nav stays static.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    // Uploads live above the screens so they keep going while Abdul moves around.
    <UploadProvider>
      <main className="pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <Suspense>
          <LifterOnly>{children}</LifterOnly>
        </Suspense>
      </main>
      {/* usePathname can suspend on dynamic routes when cacheComponents is on. */}
      <Suspense fallback={<BottomNavView activeHref={null} />}>
        <BottomNav />
      </Suspense>
    </UploadProvider>
  );
}

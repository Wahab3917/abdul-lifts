import { PageContainer } from "@/components/PageContainer";

/** Shown at once when a video is opened: the player area, controls and set line. */
export default function LiftLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading video">
      <div className="mx-auto max-w-2xl pt-[env(safe-area-inset-top)]">
        <span className="skeleton block aspect-[4/5] max-h-[56vh] w-full rounded-none" />
        <div className="px-safe flex items-center gap-3 py-4">
          <span className="skeleton block size-8 rounded-full" />
          <span className="skeleton block size-8 rounded-full" />
          <span className="skeleton block size-8 rounded-full" />
          <span className="skeleton ml-auto block h-11 w-16 rounded-xl" />
        </div>
      </div>
      <PageContainer>
        <span className="skeleton mt-4 block h-6 w-40" />
        <div className="mt-4 flex gap-10">
          <span className="skeleton block h-8 w-24" />
          <span className="skeleton block h-8 w-24" />
        </div>
      </PageContainer>
    </div>
  );
}

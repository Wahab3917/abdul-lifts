import { PageContainer } from "@/components/PageContainer";
import { WeekSkeleton } from "@/app/(app)/training/[sheet]/WeekSwitcher";

/**
 * Shown at once when Training opens from another screen: the week's title, tabs and
 * days as placeholders. Switching weeks inside Training keeps the real title and tabs
 * (WeekSwitcher shows its own skeleton under them).
 */
export default function TrainingLoading() {
  return (
    <PageContainer>
      <div role="status" aria-busy="true" aria-label="Loading training">
        <div className="mt-6 flex items-start justify-between gap-4">
          <div>
            <span className="skeleton block h-5 w-40" />
            <span className="skeleton mt-3 block h-14 w-52" />
          </div>
          <span className="skeleton block h-11 w-24 rounded-xl" />
        </div>
        <div className="border-line mt-6 flex gap-5 border-b pb-3">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <span key={i} className="skeleton block h-6 w-8" />
          ))}
        </div>
        <WeekSkeleton />
      </div>
    </PageContainer>
  );
}

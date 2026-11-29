import { PageContainer } from "@/components/PageContainer";

/** Shown at once when Peaks opens: title, tabs, the attempts table and the chart. */
export function PeaksSkeleton() {
  return (
    <PageContainer>
      <div role="status" aria-busy="true" aria-label="Loading peaks">
        <span className="skeleton mt-6 block h-14 w-44" />
        <div className="border-line mt-6 flex gap-8 border-b pb-3">
          <span className="skeleton block h-6 w-16" />
          <span className="skeleton block h-6 w-16" />
        </div>
        {[0, 1, 2].map((r) => (
          <div key={r} className="border-line grid grid-cols-[5.5rem_repeat(3,minmax(0,1fr))] gap-2 border-b py-3">
            <span className="skeleton block h-5 w-16 self-center" />
            {[0, 1, 2].map((c) => (
              <span key={c} className="skeleton block h-16 rounded-xl" />
            ))}
          </div>
        ))}
        <span className="skeleton mt-10 block h-5 w-40" />
        <div className="mt-6 grid h-48 grid-cols-3 items-end gap-4">
          <span className="skeleton block h-2/3" />
          <span className="skeleton block h-5/6" />
          <span className="skeleton block h-full" />
        </div>
      </div>
    </PageContainer>
  );
}

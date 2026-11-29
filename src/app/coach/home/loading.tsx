import { PageContainer } from "@/components/PageContainer";

/** Shown at once when Home opens: wordmark, the lifter, the total and this week. */
export default function HomeLoading() {
  return (
    <PageContainer wide>
      <div role="status" aria-busy="true" aria-label="Loading home">
        <div className="flex min-h-11 items-center justify-between">
          <span className="skeleton block h-7 w-36" />
          <span className="skeleton block size-8 rounded-full" />
        </div>
        <div className="mt-8 lg:grid lg:grid-cols-2 lg:gap-16">
          <span className="skeleton block aspect-square w-full rounded-2xl" />
          <div className="mt-8 lg:mt-0">
            <span className="skeleton block h-20 w-56" />
            <span className="skeleton mt-4 block h-4 w-64" />
            <div className="border-line mt-6 grid grid-cols-3 gap-4 border-y py-5">
              {[0, 1, 2].map((i) => (
                <div key={i}>
                  <span className="skeleton block h-4 w-14" />
                  <span className="skeleton mt-3 block h-7 w-16" />
                </div>
              ))}
            </div>
            <span className="skeleton mt-8 block h-5 w-28" />
            <span className="skeleton mt-4 block h-1 w-full" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="border-line flex min-h-14 items-center gap-5 border-b py-3 last:border-b-0">
                <span className="skeleton block h-6 w-8" />
                <span className="skeleton block h-4 flex-1" />
                <span className="skeleton block h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

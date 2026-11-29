import { PageContainer } from "@/components/PageContainer";

/** Shown at once when a day is opened, shaped like the Day screen. */
export default function DayLoading() {
  return (
    <PageContainer>
      <div role="status" aria-busy="true" aria-label="Loading day">
        <span className="skeleton block h-5 w-24" />
        <span className="skeleton mt-5 block h-16 w-48" />
        <span className="skeleton mt-3 block h-4 w-40" />

        <div className="border-line mt-6 flex gap-10 border-b pb-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <span className="skeleton block h-7 w-14" />
              <span className="skeleton block h-3.5 w-16" />
            </div>
          ))}
        </div>

        <div className="border-line border-b py-6">
          <span className="skeleton block h-5 w-28" />
          <span className="skeleton mt-4 block h-4 w-2/3" />
        </div>

        {[0, 1].map((l) => (
          <div key={l} className="pt-8">
            <span className="skeleton block h-6 w-32" />
            <div className="mt-4 grid grid-cols-2 gap-4">
              {[0, 1].map((s) => (
                <div key={s}>
                  <span className="skeleton block aspect-[9/8] rounded-2xl" />
                  <span className="skeleton mt-3 block h-3.5 w-16" />
                  <span className="skeleton mt-2 block h-6 w-24" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PageContainer>
  );
}
